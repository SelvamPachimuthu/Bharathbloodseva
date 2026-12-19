# e-RaktKosh Integration Investigation

Status: **not integrated**. Access is subject to authorization by the competent
Indian authorities. No e-RaktKosh data is fetched, scraped or displayed by
RaktaSetu today.

## What e-RaktKosh is

e-RaktKosh is the national blood bank management information system maintained
under India's blood transfusion programme (National Blood Transfusion Council /
NACO, CDSCO, Ministry of Health and Family Welfare, with IHMCL as the
implementing agency). It provides a public portal where citizens can look up
blood availability and blood banks, and it is used by many blood banks to
maintain stock and donation records.

Official starting points:

- https://eraktkosh.in (public portal)
- https://nbtc.naco.gov.in (National Blood Transfusion Council)
- https://cdsco.gov.in (drugs and blood centre regulation)
- https://abdm.gov.in (Ayushman Bharat Digital Mission, for consented health data exchange)

Public web access does **not** grant an API right. Automated scraping of the
portal is technically fragile and legally inappropriate; RaktaSetu does not do
it.

## Access path (required before any code exchange)

1. **Written request** to NBTC / CDSCO / the e-RaktKosh programme owner,
   describing the product, the exact data needed, the purpose (city
   availability display and emergency routing), and the security posture.
2. **Data-sharing agreement / MoU** covering permitted use, attribution,
   retention, no re-identification, incident reporting and audit rights.
3. **Technical onboarding**: API documentation, sandbox or test credentials,
   client registration (API key, mTLS certificate or OAuth client), IP
   allow-listing and rate limits.
4. **Security and privacy review**: DPIA, data-flow diagram, penetration-test
   summary, breach notification contact, DPDP Act consent posture.
5. **Approval and production credentials**, with a named integration owner on
   both sides.

The `IntegrationConnection` model (`type = ERAKTKOSH`) tracks this lifecycle:
`DISCONNECTED → PENDING_AUTHORIZATION → CONNECTED | ERROR | DISABLED`.

## Proposed integration design (only after approval)

### Principles

- Read-only by default. RaktaSetu never writes clinical records or makes
  reservations in another government system.
- Aggregate availability only. No patient or donor identifiers are sent or
  received.
- Separate presentation. e-RaktKosh counts are labelled with their source and
  timestamp and are **never merged** into RaktaSetu's eligible-unit counts
  (which would double count and hide freshness).
- Feature-flagged and fail-open to RaktaSetu's own data with a clear label.

### Read path

```
e-RaktKosh authorized API
  → integration worker (BullMQ, rate-limited)
  → raw snapshot table (source, fetchedAt, payload hash)
  → normalizer (state/district/city/PIN, 8 groups, 8 components)
  → Redis cache 5–15 min
  → public availability page section "Partner data · e-RaktKosh · updated 12 min ago"
```

### Field mapping

| RaktaSetu | e-RaktKosh (to be confirmed from official docs) |
| --- | --- |
| State / district / city / PIN | State / district / city / PIN fields |
| 8 blood groups | Source group codes (including any combined groups → explicit `UNKNOWN` bucket, never guessed) |
| Components | Component codes (whole blood, PRBC, plasma, platelets …) |
| Available units | Source stock quantity + source timestamp |
| Facility identity | Facility name / licence / address / phone |

Mapping is configurable and versioned. Unknown source codes are logged and
displayed as "unmapped", never silently coerced.

### Emergency forwarding (optional, only if approved)

If the programme permits it, a verified emergency request could be forwarded
as a notification/reference to a nearest facility, with the patient's contact
shared only under explicit consent. RaktaSetu would still create reservations
only through the facility's own confirmation in RaktaSetu's workflow. No
automated allocation.

### Non-functional requirements

- mTLS or API key from Secrets Manager; IP allow-list; no credentials in code.
- Exponential backoff, circuit breaker, dead-letter queue, idempotent upserts.
- Rate limit below the agreed quota; Redis lock per source.
- Prometheus/CloudWatch metrics: fetched, rejected, unmapped, stale.
- Full audit of sync runs and administrative configuration changes.
- Kill switch: `ERAKTKOSH_ENABLED=false` and `IntegrationStatus.DISABLED`.

## Current code

- `apps/api/src/modules/integrations` exposes the honest status:
  `GET /integrations/eraktkosh/status`.
- `POST /integrations/eraktkosh/sync` returns a `400` explaining that access is
  not authorized until credentials and approval exist. It never pretends to
  sync.
- Environment variables `ERAKTKOSH_ENABLED`, `ERAKTKOSH_BASE_URL`,
  `ERAKTKOSH_API_KEY` are reserved.

## Risks and open questions

| Risk | Mitigation |
| --- | --- |
| Access not granted | Product works fully without it; pursue ABDM or state networks |
| Data quality / duplication | Separate source-labelled display; no merging |
| Rate limits / downtime | Cache, circuit breaker, fail-open to own data |
| Legal constraints on donor/patient data | Aggregate-only exchange; DPIA; no PII |
| API changes | Versioned mapper, contract tests against sandbox |
| Attribution requirements | Source label and timestamp on every UI surface |

## Alternatives worth pursuing in parallel

- **ABDM / Health Information Exchange** for consented patient records between
  hospitals, with a Health Information Provider/User registration.
- **State blood transfusion councils** that run their own networks and can
  authorize city availability feeds.
- **Direct hospital/blood bank integrations** (HL7v2, FHIR) where facilities
  already run a blood bank system.
- **Public data publication** if the government releases open aggregate
  datasets under an open licence.

## Next actions

1. Draft the access request and data-sharing scope.
2. Identify the correct programme contact and submit through the blood bank's
   licensing authority.
3. Prepare the security/privacy pack (this document, DPIA, architecture).
4. On sandbox access: implement the mapper behind the existing integration
   registry, with contract tests and a kill switch.
