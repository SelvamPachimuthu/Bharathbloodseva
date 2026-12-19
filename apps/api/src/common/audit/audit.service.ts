import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  tenantId?: string | null;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

/**
 * Append-only, hash-chained audit trail.
 *
 * Each entry stores the hash of the previous entry for the tenant, making
 * tampering detectable. A PostgreSQL advisory lock serialises appends per
 * tenant so the chain cannot fork under concurrency. Database triggers forbid
 * UPDATE/DELETE.
 *
 * Audit failures are reported but do not roll back the business operation;
 * medical/inventory writes also emit domain events that are independently
 * append-only. Set `AUDIT_STRICT=true` to fail closed instead.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    const strict = process.env.AUDIT_STRICT === 'true';
    try {
      await this.prisma.$transaction(async (tx) => {
        const tenantId = entry.tenantId ?? null;
        if (tenantId) {
          await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
        }
        await tx.$executeRaw`SELECT set_config('app.service_role', 'true', true)`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenantId ?? 'global'}))`;

        const previous = await tx.auditLog.findFirst({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          select: { hash: true },
        });

        const createdAt = new Date();
        const payload = {
          tenantId,
          actorUserId: entry.actorUserId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          before: entry.before ?? null,
          after: entry.after ?? null,
          ipAddress: entry.ipAddress ?? null,
          userAgent: entry.userAgent ?? null,
          requestId: entry.requestId ?? null,
          createdAt: createdAt.toISOString(),
        };
        const hash = createHash('sha256')
          .update(`${previous?.hash ?? ''}${JSON.stringify(payload)}`)
          .digest('hex');

        await tx.auditLog.create({
          data: {
            tenantId,
            actorUserId: entry.actorUserId ?? null,
            action: entry.action,
            entityType: entry.entityType,
            entityId: entry.entityId ?? null,
            before: (entry.before ?? undefined) as never,
            after: (entry.after ?? undefined) as never,
            ipAddress: entry.ipAddress ?? null,
            userAgent: entry.userAgent ?? null,
            requestId: entry.requestId ?? null,
            prevHash: previous?.hash ?? null,
            hash,
            createdAt,
          },
        });
      });
    } catch (error) {
      this.logger.error(`Audit write failed: ${(error as Error).message}`);
      // Hook point for Sentry.captureException(error).
      if (strict) throw error;
    }
  }
}
