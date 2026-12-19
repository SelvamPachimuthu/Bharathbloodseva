# User Permission Matrix

Roles are assigned through `Membership`. Permissions are checked by the
`PermissionsGuard` on every endpoint. `own` means the record must belong to the
caller's facility; `region` means the record must be inside the administrator's
city/district.

Legend: ✅ full · 🔶 scoped · 👁 read-only · ❌ none

| Capability | Super Admin | Platform Admin | Blood Bank Owner | Blood Bank Manager | Inventory Staff | Hospital Admin | Hospital Staff | City Admin | District Admin | Donor | Patient / Public |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Manage tenants / subscriptions | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| View all blood banks (incl. unverified) | ✅ | ✅ | own | own | own | 👁 verified | 👁 verified | 👁 verified region | 👁 verified region | ❌ | 👁 public directory |
| Verify / reject blood bank | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Verify / reject hospital | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Edit facility profile | ✅ | ✅ | own | own | ❌ | own | ❌ | ❌ | ❌ | ❌ | ❌ |
| Register blood units / batches | ✅ | ✅ | own | own | own | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Test / release / discard units | ✅ | ✅ | own | own | own | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Cancel reservation | ✅ | ✅ | own | own | own | own request | ❌ | ❌ | ❌ | ❌ | ❌ |
| Issue units | ✅ | ✅ | own | own | own | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Create emergency request | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Verify emergency request | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Confirm availability for request | ✅ | ✅ | own | own | own | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Track request | ✅ | ✅ | own | own | own | own | own | region | region | own | own |
| Register as donor | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Manage own donation history | ✅ | ✅ | own | own | own | own | own | own | own | own | own |
| Read donor contact details | ✅ | ✅ | consent | consent | ❌ | ❌ | ❌ | ❌ | ❌ | own | ❌ |
| Export donor medical record | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | own | ❌ |
| View city availability dashboard | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| View regional analytics | ✅ | ✅ | own | own | ❌ | own | 👁 | region | region | ❌ | ❌ |
| Manage low-stock thresholds | ✅ | ✅ | own | own | ❌ | own | ❌ | ❌ | ❌ | ❌ | ❌ |
| View audit logs | ✅ | ✅ | own | ❌ | ❌ | ❌ | ❌ | region | region | ❌ | ❌ |
| Export reports | ✅ | ✅ | own | own | ❌ | own | ❌ | region | region | own history | ❌ |
| Manage integrations | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Manage city / district records | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | region | region | ❌ | ❌ |

## Consent-scoped donor access

`donor:read:contact` additionally requires an active `DonorConsent` scope:

- `EMERGENCY_CONTACT` – contact may be shared with a verified facility when a
  matching emergency request exists.
- `RESEARCH` – aggregated, de-identified data only.
- `MARKETING` – off by default, never required to donate.

Consent is recorded as append-only `DonorConsentEvent` rows with timestamp,
scope, granted/revoked and IP. Revocation takes effect immediately.

## Medical data access

`medical:read` is limited to Super Admin (break-glass, audited), the donor
themselves, and facility staff where the unit is stored. Every access is written
to `AuditLog` with the actor, patient/unit reference and purpose.
