# Deployment and Operations

RaktaSetu deploys independently from the other products in the ecosystem. It
shares only the central identity, tenant and billing services.

## 1. Prerequisites

| Tool | Version |
| --- | --- |
| Node.js | 20 LTS+ |
| npm | 10+ |
| PostgreSQL | 16 |
| Redis | 7 |
| Flutter | 3.22+ (mobile) |
| AWS CLI | v2 (cloud) |
| Docker | optional, for local dependencies |

## 2. Local development

```bash
# from the repository root
npm install                 # postinstall builds @raktasetu/shared
docker compose up -d postgres redis
cp .env.example .env
npm run db:generate
npm run db:migrate
npm run db:seed

# hardening SQL (append-only triggers, eligibility view, sequence, indexes)
psql "$DIRECT_DATABASE_URL" -f packages/database/sql/001_hardening.sql
psql "$DIRECT_DATABASE_URL" -f packages/database/sql/002_rls.sql

npm run dev:api            # http://localhost:4000/api/v1
npm run dev:web            # http://localhost:3000
```

Mobile:

```bash
cd apps/mobile
flutter create --platforms=android,ios --org in.raktasetu .
flutterfire configure
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

## 3. Configuration

All variables are listed in `.env.example`. Production values live in AWS
Secrets Manager (one secret per environment, injected as environment variables
by ECS).

Critical production secrets:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | API connection (app role, TLS required) |
| `DIRECT_DATABASE_URL` | Migration connection (owner role) |
| `REDIS_URL` | Cache and BullMQ (`rediss://` with auth) |
| `CENTRAL_JWKS_URI`, `CENTRAL_ISSUER`, `CENTRAL_AUDIENCE` | Identity verification |
| `FIELD_ENCRYPTION_KEY` | 32-byte base64 AES key (KMS-managed) |
| `CENTRAL_BILLING_WEBHOOK_SECRET` | Billing webhook HMAC |
| `FCM_*`, `SMS_API_KEY`, `SMTP_*` | Notification providers |
| `SENTRY_DSN` | Error reporting |

Never commit `.env`. Rotate the field-encryption key with a re-encryption
migration (old key retained for read during rotation).

## 4. Database roles and RLS

```sql
CREATE ROLE raktasetu_owner LOGIN PASSWORD '…';
CREATE ROLE raktasetu_app  LOGIN PASSWORD '…';
-- owner runs migrations; app gets DML only
GRANT USAGE ON SCHEMA public TO raktasetu_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO raktasetu_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO raktasetu_app;
```

`002_rls.sql` enables row-level security on tenant, request and user-owned
tables. The API opens context-aware transactions for the critical inventory,
audit and event flows (`PrismaService.withTenant` / `withService`), and all
services enforce tenant and facility scoping in application code. Deployments
that enable RLS for every table must ensure every request path runs through a
context-aware transaction (or a `BYPASSRLS` worker role) before flipping the
switch; the policies are provided as a defence-in-depth reference. Application
authorization is mandatory in every deployment.

Migrations:

```bash
npx prisma migrate deploy --schema packages/database/prisma/schema.prisma
psql "$DIRECT_DATABASE_URL" -f packages/database/sql/001_hardening.sql
psql "$DIRECT_DATABASE_URL" -f packages/database/sql/002_rls.sql
```

## 5. AWS reference architecture

Region: `ap-south-1` (Mumbai), three availability zones.

| Layer | Service | Notes |
| --- | --- | --- |
| Edge | Route 53 + CloudFront + WAF + ACM | TLS, DDoS/bot rules, geo rate limits |
| Web | ECS Fargate `raktasetu-web` | Next.js, 2–10 tasks, behind CloudFront/ALB |
| API | ECS Fargate `raktasetu-api` | NestJS, 2–20 tasks, ALB health `/api/v1/health` |
| Worker | ECS Fargate `raktasetu-worker` | BullMQ processors + schedulers, 1–4 tasks |
| Database | RDS PostgreSQL 16 Multi-AZ | `db.r6g.xlarge`, gp3, PITR, 35-day backups |
| Cache/queue | ElastiCache Redis 7 Multi-AZ | auth token, encryption in transit |
| Documents | S3 `raktasetu-documents-prod` | private, SSE-KMS, versioned, signed URLs |
| Secrets | Secrets Manager + KMS | rotation for DB and webhook secrets |
| Observability | CloudWatch + Sentry | logs, metrics, alarms, traces |
| Registry | ECR | immutable image tags per commit |

Security groups: ALB → API only on 4000; API/worker → RDS 5432 and Redis 6379;
no public database subnets. ECS tasks in private subnets with NAT for outbound.

## 6. Container images

Reference Dockerfiles are in `apps/api/Dockerfile` and `apps/web/Dockerfile`.
Build from the repository root:

```bash
docker build -f apps/api/Dockerfile -t raktasetu-api:$(git rev-parse --short HEAD) .
docker build -f apps/web/Dockerfile -t raktasetu-web:$(git rev-parse --short HEAD) .
```

## 7. CI/CD pipeline

Recommended GitHub Actions stages:

1. **Quality** – `npm ci`, `npm run build`, `npm test`, Prisma validate, Flutter analyze/test.
2. **Security** – `npm audit --omit=dev`, CodeQL, container scan (Trivy), secret scan.
3. **Build** – API/web images to ECR, Flutter AAB/IPA artifacts.
4. **Migrate** – one-off ECS task runs `prisma migrate deploy` + hardening SQL
   (requires approval).
5. **Deploy** – rolling ECS update for API, then worker, then web; smoke tests
   against `/health` and public availability.
6. **Mobile** – upload AAB to Play Console internal track; IPA to TestFlight.

Blue/green or rolling with ALB deregistration delay; database migrations must be
backward compatible (expand → migrate → contract).

## 8. Backups and disaster recovery

| Asset | Mechanism | Retention |
| --- | --- | --- |
| PostgreSQL | RDS automated backups + PITR, cross-region snapshot copy | 35 days + monthly |
| S3 documents | Versioning + cross-region replication | Lifecycle 7 years |
| Redis | Ephemeral; queues rebuilt from DB state | n/a |
| Secrets | Secrets Manager versioning | Per policy |
| Config/IaC | Git + Terraform state (S3/DynamoDB lock) | Forever |

- **RPO:** 5 minutes (PITR). **RTO:** 4 hours.
- Quarterly restore drills into an isolated account; record duration and
  verification queries (audit chain head, request counts).
- Redis loss is safe: reservations and notifications are persisted in
  PostgreSQL; jobs are idempotent (dedupe keys and terminal status checks).
- Full regional failure: restore RDS from the cross-region snapshot, re-point
  DNS, deploy images in the secondary region, rotate secrets.

## 9. Observability and alerting

- Sentry for API/web/mobile crashes with release + request id tags.
- CloudWatch alarms: ALB 5xx > 1%, p95 latency > 800 ms, RDS CPU > 80%,
  free storage < 20%, Redis evictions, ECS task restarts, queue depth > 1 000,
  failed jobs > 20, stale inventory facilities > threshold.
- Structured JSON logs with `requestId`, `tenantId`, `userId` (never PII).
- Dashboards: request rate/latency/errors, emergency SLA breaches, reservation
  conflicts, notification delivery failures, audit chain verification.

## 10. Release checklist

- [ ] Tests green; Prisma schema validated; migration reviewed
- [ ] No new sensitive fields logged (audit redaction test)
- [ ] Permission matrix unchanged or documented
- [ ] Environment variables added to Secrets Manager
- [ ] Backup verified before migration
- [ ] Smoke: availability search, reserve/issue in staging, emergency flow,
      webhook signature rejection
- [ ] Sentry release created; rollback image tagged

## 11. Rollback

ECS keeps the previous task definition; roll back by deploying the previous
image. Database migrations are forward-only: write compensating migrations.
If an emergency workflow regression is found, disable the affected endpoint via
WAF/feature flag while keeping read-only availability online.
