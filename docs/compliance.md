# Safety and Compliance

RaktaSetu is coordination software, not a medical device. It never performs
automated blood compatibility testing or makes transfusion decisions. This
document maps the required controls to implementation.

## 1. Official facility verification

- Blood banks and hospitals register with statutory registration/licence
  numbers, licence expiry, address, contact and (optionally) coordinates.
- New facilities start as `PENDING`; platform administrators review and set
  `VERIFIED`, `REJECTED` or `SUSPENDED`.
- Only `VERIFIED` facilities appear in public directories and contribute to
  public availability.
- Every verification decision is written to the audit log with the actor and
  reason.
- Verification is an additional review, not a replacement for CDSCO/state
  licensing.

## 2. Data freshness indicators

- Each inventory mutation updates `BloodBank.dataFreshnessAt`.
- Public availability and directory responses include `freshnessStatus`
  (`FRESH ≤ 24 h`, `AGING ≤ 72 h`, `STALE > 72 h`, `UNKNOWN`).
- City dashboards list per-facility freshness; a scheduled job monitors stale
  facilities.
- Stale data is labelled, never silently presented as current.

## 3. Authorized inventory management

- Only memberships scoped to the facility (owner, manager, inventory staff) or
  platform administrators may mutate inventory.
- Every unit registration, test, release, discard, reservation, cancellation
  and issuance is permission-checked and written to append-only history.
- Only eligible units (verified facility, released, non-reactive, unexpired,
  unreserved, available) can be reserved or publicly counted.
- Reservation uses serializable transactions, row locks, optimistic versions
  and a partial unique index to prevent overselling.

## 4. Donor privacy and explicit consent

- Four independent scopes: emergency contact, donation history, research,
  marketing (off by default).
- Consent is recorded as append-only events with scope, action, timestamp, IP
  and user agent; revocation applies immediately.
- Staff-facing donor lookup returns contact details only with
  `EMERGENCY_CONTACT` consent and the `donor:read:contact` permission.
- Donors can export their data (JSON) from the donor portal.

## 5. Patient information protection

- Patient name, contact phone and clinical notes are encrypted with AES-256-GCM
  before storage.
- API responses are field-scoped: requesters, treating hospital staff and
  platform administrators (break-glass) see details; responding blood bank
  staff see masked name/phone; others see no patient identifiers.
- Documents are referenced by object key in private S3 with short-lived signed
  URLs.
- Audit payload redaction removes patient identifiers and secrets.

## 6. Medical data access controls

- Role-based permissions plus facility/region scoping on every endpoint
  (see the permission matrix).
- Central identity tokens only; no local passwords. Tenant resolution is
  explicit per request.
- Break-glass access is limited to Super Admin and audited.
- Least privilege database roles; encryption in transit and at rest.

## 7. Immutable inventory audit trails

- `audit_logs` are hash-chained per tenant (SHA-256 over previous hash +
  canonical payload) with an advisory lock serialising appends.
- Database triggers reject `UPDATE`, `DELETE` and `TRUNCATE` on audit logs,
  unit events, emergency events and donor consent events.
- `unit_events` and `emergency_request_events` capture every lifecycle change.

## 8. Secure authentication

- OIDC authorization code + PKCE via central identity; short-lived access
  tokens verified via JWKS; refresh handled by identity.
- WebSocket handshake verifies the same token.
- Signed, idempotent billing webhooks.
- Secrets in AWS Secrets Manager; TLS everywhere.

## 9. Regulatory compliance workflows

- Retention of request, issuance and audit records for the period required by
  blood safety and medical record rules.
- Immutable records for inspection; exportable reports.
- Grievance/privacy contact and data-subject rights (access, correction,
  consent withdrawal, portability, erasure where not legally retained).
- e-RaktKosh integration only under written authorization
  (see [integration-eraktkosh.md](integration-eraktkosh.md)).
- Aligns with India&apos;s Digital Personal Data Protection Act principles:
  purpose limitation, consent, data minimisation, security safeguards,
  breach notification process and grievance redressal.

## 10. Backup and disaster recovery

See [deployment.md](deployment.md). RDS PITR with cross-region snapshots,
S3 versioning/replication, quarterly restore drills, documented RPO/RTO.

## 11. Clinical safety boundaries

- No automated blood group compatibility, antibody screening or cross-match
  decisions.
- No automated allocation based on clinical suitability; staff choose units.
- Blood group and component matching for a request is an exact-attribute
  supply check, not a compatibility determination.
- Every screen carries a notice pointing to the hospital blood bank for final
  confirmation; emergency pages advise calling 108.

## 12. Incident response

1. Detect (Sentry, CloudWatch, user report).
2. Contain (revoke credentials, rotate keys, disable endpoint).
3. Assess personal-data impact; preserve audit logs (export to WORM storage).
4. Notify the Data Protection Board and affected principals within statutory
   timelines where a breach is confirmed.
5. Remediate, verify the audit chain, publish a post-incident review.

## 13. Open questions for legal review

- Exact retention periods by state and record type.
- Whether donor data counts as sensitive personal data under current DPDP
  rules and the corresponding consent notice wording.
- Data-sharing agreements for government platforms (e-RaktKosh, ABDM).
