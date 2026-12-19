# RaktaSetu Architecture

## 1. Context

RaktaSetu is product #6 in a multi-tenant SaaS ecosystem. It is independently
branded and deployed, but shares three capabilities from the central platform:

- **Identity** – OIDC authorization-code flow with PKCE. The central identity
  service issues short-lived access tokens (JWT, RS256) and rotating refresh
  tokens. RaktaSetu verifies tokens with the central JWKS endpoint and never
  stores passwords.
- **Tenant management** – every request carries a tenant claim. Teardown,
  suspension and plan changes are pushed from the central platform and cached in
  the local `Tenant` table.
- **Billing** – subscriptions for RaktaSetu are defined centrally; usage events
  are emitted to the central billing service over a signed webhook.

Everything else (database, backend, web, mobile, dashboards) belongs to
RaktaSetu.

## 2. High-level diagram

```mermaid
flowchart TB
  subgraph Clients
    WEB[Next.js web app<br/>public site + portals]
    AND[Flutter Android]
    IOS[Flutter iOS]
    EXT[Hospital / blood bank<br/>integration clients]
  end

  subgraph Edge
    CDN[CloudFront + WAF]
    LB[Application Load Balancer]
  end

  subgraph API["NestJS API (ECS service)"]
    REST[REST controllers]
    WS[WebSocket gateway]
    GUARD[Auth + roles + tenant guards]
    AUD[Audit interceptor]
    INV[Inventory engine]
    EMR[Emergency request engine]
    NTF[Notification engine]
    ADM[Admin / analytics]
  end

  subgraph Workers["BullMQ workers (ECS service)"]
    EXP[Expiry scanner]
    FRESH[Data-freshness monitor]
    NOTIF_DISPATCH[Notification dispatcher]
    REQ_EXPIRE[Request expiry]
    REPORT[Report builder]
  end

  subgraph Data
    PG[(PostgreSQL 16<br/>dedicated per product)]
    RD[(Redis 7<br/>cache + queues)]
    S3[(S3 documents)]
  end

  subgraph Central["Central SaaS platform"]
    IDP[Identity / OIDC]
    TNT[Tenant service]
    BIL[Billing service]
  end

  subgraph ThirdParty
    FCM[Firebase Cloud Messaging]
    SMS[SMS provider]
    SMTP[Email provider]
    MAPS[Mapbox / Google Maps]
    SENTRY[Sentry]
    RAKTKOSH[e-RaktKosh<br/>subject to authorization]
  end

  WEB --> CDN --> LB
  AND --> LB
  IOS --> LB
  EXT --> LB
  LB --> REST
  LB --> WS
  REST --> GUARD --> INV & EMR & NTF & ADM
  REST --> AUD --> PG
  WS <--> RD
  INV --> PG
  EMR --> PG
  NTF --> RD
  Workers --> PG
  Workers --> RD
  NOTIF_DISPATCH --> FCM
  NOTIF_DISPATCH --> SMS
  NOTIF_DISPATCH --> SMTP
  WEB --> MAPS
  GUARD --> IDP
  REST --> TNT
  API --> BIL
  API --> SENTRY
  API -. optional .-> RAKTKOSH
  ADM --> S3
```

## 3. Technology decisions

| Concern | Choice | Reason |
| --- | --- | --- |
| Web | Next.js 14 App Router, TypeScript | Public SEO pages and authenticated portals in one app; server components for dashboards. |
| UI | Tailwind CSS + shadcn/ui-style primitives | Consistent accessible components with full design control. |
| API | NestJS 10 | Modular DI, guards/interceptors fit the multi-tenant and RBAC needs. |
| DB | PostgreSQL 16 + Prisma | Strong relational integrity, row-level security, serializable transactions. |
| Cache/queue | Redis 7 + BullMQ | Availability cache, rate limits, notification and scanner jobs. |
| Realtime | NestJS WebSocket gateway (socket.io) with Redis adapter | Live emergency request and inventory updates across replicas. |
| Mobile | Flutter 3 | One codebase for Android and iOS. |
| Push | Firebase Cloud Messaging | Standard cross-platform delivery. |
| Maps | Mapbox (default), Google Maps adapter | Location pins and city directory. |
| Errors | Sentry | Client and server error tracking. |

## 4. Multi-tenancy

Two tenant dimensions exist:

1. **SaaS tenant** – the paying organization (a blood bank network, hospital
   group, or government body). Stored in `Tenant`, linked to the central
   `centralTenantId`.
2. **Facility** – a blood bank or hospital within a tenant. A tenant may own
   several facilities; users are scoped through `Membership.facilityId`.

Isolation strategy: shared schema with mandatory `tenantId` on every
tenant-owned table, enforced by service-layer scoping in the application and by
PostgreSQL row-level security (RLS) as defence in depth. The API sets
`app.tenant_id`, `app.user_id` and region ids per transaction for the critical
inventory, audit and event flows. City and district administrators are
cross-tenant readers scoped to a region; their role grants read-only access to
verified facility data for that region (see the permission matrix).

## 5. Availability engine

Only fully eligible units can be presented as available:

```
releaseStatus = RELEASED
AND testingStatus = TESTED_NON_REACTIVE
AND expiryDate > now()
AND status = AVAILABLE
AND NOT EXISTS active reservation
AND facility.verificationStatus = VERIFIED
```

The rule is implemented once in `InventoryAvailabilityRepository` and exposed
through the `blood_unit_availability` SQL view so reports and the public API
cannot diverge.

Availability is cached in Redis for 30 seconds per
`city × bloodGroup × component`, invalidated on any inventory mutation. The
public endpoint additionally returns `dataFreshnessAt` so consumers know how
old the underlying counts are.

## 6. Reservation concurrency

Reservations must never double-book a unit:

1. Open a `SERIALIZABLE` transaction.
2. `SELECT ... FOR UPDATE` the candidate units ordered by expiry.
3. Re-check eligibility inside the transaction.
4. Create `Reservation` rows and set `BloodUnit.status = RESERVED`.
5. Commit; on serialization failure retry up to 3 times with jitter.

An `EXCLUSIVE` partial unique index on `Reservation(unitId) WHERE status = 'ACTIVE'`
is the final database-level guard against overselling.

Reservations expire (default 2 hours, 30 minutes for emergency) via a BullMQ job
that releases units back to `AVAILABLE`.

## 7. Emergency request workflow

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED
  SUBMITTED --> VERIFIED: requester + supporting info verified
  SUBMITTED --> REJECTED: invalid / duplicate
  VERIFIED --> SEARCHING: facility search dispatched
  SEARCHING --> CONFIRMED: facility confirms availability + reservation
  SEARCHING --> UNFULFILLED: no facility confirmed before SLA
  CONFIRMED --> PARTIALLY_FULFILLED: some units issued
  CONFIRMED --> FULFILLED: all units issued
  PARTIALLY_FULFILLED --> FULFILLED
  SUBMITTED --> CANCELLED
  VERIFIED --> CANCELLED
  SEARCHING --> CANCELLED
  CONFIRMED --> EXPIRED
  UNFULFILLED --> [*]
  FULFILLED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
  EXPIRED --> [*]
```

Every transition writes an `EmergencyRequestEvent` and an immutable `AuditLog`
row. A reservation is only created after a facility explicitly confirms
availability. The platform never decides blood compatibility.

## 8. Data protection

- Patient-identifying fields (`patientName`, `contactPhone`, `supporting
  document references`) are encrypted at rest with AES-256-GCM envelope
  encryption; searchable indexes are built on hashed values only.
- Donor contact details are visible only when the donor has granted the
  relevant consent scope, and only to roles with `donor:read:contact`.
- Access to medical data is logged. Audit logs are append-only (revoked
  UPDATE/DELETE grants) and hash-chained.
- Documents live in private S3 buckets with short-lived signed URLs.

## 9. Deployment topology

- AWS `ap-south-1` (Mumbai) primary region; `ap-south-1` multi-AZ for PostgreSQL
  (RDS), ECS services and Redis (ElastiCache).
- CloudFront + WAF in front of the Next.js app; ALB in front of the API.
- Separate ECS services: `api`, `worker`, `web`.
- Static/mobile assets: S3 + CloudFront.
- Backups: RDS automated backups (35 days) + cross-region snapshots; S3
  versioning and replication. See [deployment](deployment.md).
