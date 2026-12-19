import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { PrincipalRequest } from '../auth/guards/central-auth.guard';
import { AuditService } from './audit.service';

const SENSITIVE_KEY = /(password|token|secret|authorization|patientName|contactPhone|clinicalNotes|medicalNotes)/i;
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[depth-limit]';
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? '[redacted]' : redact(val, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 300) return `${value.slice(0, 300)}…`;
  return value;
}

/**
 * Records every mutating HTTP request. Domain services additionally write
 * semantic audit entries (e.g. UNIT_ISSUED) with before/after snapshots.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<PrincipalRequest>();
    if (!MUTATING.has(request.method.toUpperCase())) return next.handle();

    return next.handle().pipe(
      tap((responseBody) => {
        const principal = request.principal;
        void this.audit
          .log({
            tenantId: principal?.activeTenantId ?? null,
            actorUserId: principal?.user.id ?? null,
            action: `http.${request.method.toLowerCase()}`,
            entityType: 'HttpRequest',
            after: { path: request.originalUrl, response: redact(responseBody) },
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'] ?? null,
            requestId: request.requestId ?? null,
          })
          .catch(() => undefined);
      }),
    );
  }
}
