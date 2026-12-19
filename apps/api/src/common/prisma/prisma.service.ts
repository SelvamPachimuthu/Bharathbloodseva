import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

export interface TenantContext {
  tenantId?: string | null;
  userId?: string | null;
  regionCityId?: string | null;
  regionDistrictId?: string | null;
  /** Trusted worker context; bypasses tenant/owner RLS predicates. */
  service?: boolean;
}

export interface TenantTransactionOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
  timeout?: number;
  maxWait?: number;
}

/**
 * Prisma client + helpers that open transactions with the PostgreSQL session
 * variables used by row-level security (see packages/database/sql/002_rls.sql).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Runs `fn` inside a transaction with RLS context applied. Use for every
   * request-scoped read/write that touches tenant-owned tables.
   */
  async withTenant<T>(
    ctx: TenantContext,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options: TenantTransactionOptions = {},
  ): Promise<T> {
    return this.$transaction(
      async (tx) => {
        await this.applyContext(tx, ctx);
        return fn(tx);
      },
      {
        ...(options.isolationLevel ? { isolationLevel: options.isolationLevel } : {}),
        timeout: options.timeout ?? 15000,
        maxWait: options.maxWait ?? 5000,
      },
    );
  }

  /** Background worker transaction with service-role RLS context. */
  async withService<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.withTenant({ service: true }, fn);
  }

  /** Serializable transaction for inventory mutations (reserve/issue). */
  async withSerializableTenant<T>(
    ctx: TenantContext,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.withTenant(ctx, fn, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 20000,
    });
  }

  private async applyContext(tx: Prisma.TransactionClient, ctx: TenantContext) {
    if (ctx.tenantId) {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${ctx.tenantId}, true)`;
    }
    if (ctx.userId) {
      await tx.$executeRaw`SELECT set_config('app.user_id', ${ctx.userId}, true)`;
    }
    if (ctx.regionCityId) {
      await tx.$executeRaw`SELECT set_config('app.region_city_id', ${ctx.regionCityId}, true)`;
    }
    if (ctx.regionDistrictId) {
      await tx.$executeRaw`SELECT set_config('app.region_district_id', ${ctx.regionDistrictId}, true)`;
    }
    if (ctx.service) {
      await tx.$executeRaw`SELECT set_config('app.service_role', 'true', true)`;
    }
  }
}
