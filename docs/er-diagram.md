# Database ER Diagram

The canonical schema lives in `packages/database/prisma/schema.prisma`.
This diagram is generated from the model relations.

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : has
  TENANT ||--o{ BLOOD_BANK : owns
  TENANT ||--o{ HOSPITAL : owns
  TENANT ||--o{ SUBSCRIPTION : bills
  TENANT ||--o{ AUDIT_LOG : records
  USER ||--o{ MEMBERSHIP : holds
  USER ||--o| DONOR_PROFILE : may_have
  USER ||--o{ EMERGENCY_REQUEST : submits
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : acts

  REGION_STATE ||--o{ REGION_DISTRICT : contains
  REGION_DISTRICT ||--o{ REGION_CITY : contains
  REGION_CITY ||--o{ PIN_CODE : has
  REGION_CITY ||--o{ BLOOD_BANK : hosts
  REGION_CITY ||--o{ HOSPITAL : hosts
  REGION_CITY ||--o{ DONOR_PROFILE : locates
  REGION_CITY ||--o{ EMERGENCY_REQUEST : targets

  BLOOD_BANK ||--o{ BLOOD_UNIT : stores
  BLOOD_BANK ||--o{ BLOOD_BATCH : receives
  BLOOD_BANK ||--o{ FACILITY_RESPONSE : responds
  BLOOD_BANK ||--o{ DONATION : accepts
  BLOOD_BANK ||--o{ STOCK_THRESHOLD : configures
  BLOOD_BANK ||--o{ INVENTORY_SNAPSHOT : snapshots
  HOSPITAL ||--o{ EMERGENCY_REQUEST : raises
  HOSPITAL ||--o{ ISSUANCE : receives
  HOSPITAL ||--o{ HOSPITAL_STOCK_UNIT : keeps
  USER ||--o{ DEVICE_TOKEN : registers

  DONOR_PROFILE ||--o{ DONATION : donates
  DONOR_PROFILE ||--o{ DONOR_CONSENT_EVENT : consents
  DONATION ||--o{ BLOOD_UNIT : yields

  BLOOD_BATCH ||--o{ BLOOD_UNIT : groups
  BLOOD_UNIT ||--o{ RESERVATION : reserved_by
  BLOOD_UNIT ||--o{ ISSUANCE : issued_as
  BLOOD_UNIT ||--o{ UNIT_EVENT : logs
  EMERGENCY_REQUEST ||--o{ FACILITY_RESPONSE : notified
  EMERGENCY_REQUEST ||--o{ RESERVATION : fulfils
  EMERGENCY_REQUEST ||--o{ EMERGENCY_REQUEST_EVENT : history
  RESERVATION ||--o| ISSUANCE : converted_to

  SUBSCRIPTION_PLAN ||--o{ SUBSCRIPTION : defines
```

## Entities

| Model | Purpose |
| --- | --- |
| `Tenant` | SaaS tenant mirrored from the central tenant service. |
| `User` | Identity projection (central user id, contact, status). |
| `Membership` | User ↔ tenant ↔ facility role binding. |
| `RegionState`, `RegionDistrict`, `RegionCity`, `PinCode` | Administrative hierarchy used for search. |
| `BloodBank` | Licensed blood bank facility with verification state. |
| `Hospital` | Hospital facility with verification state. |
| `DonorProfile` | Donor demographics, blood group, eligibility, consent flags. |
| `DonorConsentEvent` | Append-only consent history. |
| `Donation` | A donation event at a facility. |
| `BloodBatch` | Optional grouping of units from one collection drive. |
| `BloodUnit` | The atomic inventory item: one bag/component with its own lifecycle. |
| `UnitEvent` | Append-only lifecycle log for a unit. |
| `Reservation` | Exclusive hold on a unit for an emergency request or hospital. |
| `Issuance` | Final release of a unit to a hospital/patient. |
| `HospitalStockUnit` | Units received and held by a hospital. |
| `EmergencyRequest` | Patient/hospital blood requirement. |
| `FacilityResponse` | A blood bank's confirmation of availability for a request. |
| `EmergencyRequestEvent` | Request state transition history. |
| `Notification` | Push/SMS/email/in-app delivery record. |
| `AuditLog` | Immutable, hash-chained application audit trail. |
| `InventorySnapshot` | Periodic aggregate for freshness and analytics. |
| `StockThreshold` | Per-facility minimum units for a group/component (low-stock alerts). |
| `DeviceToken` | FCM registration tokens for push notifications. |
| `SubscriptionPlan`, `Subscription` | Product pricing and tenant subscription mirror. |
| `IntegrationConnection` | External integration state (e-RaktKosh, FCM, etc.). |

## Key integrity rules

- `BloodUnit.uniqueUnitId` is globally unique (facility-prefixed barcode).
- `BloodUnit.version` supports optimistic locking.
- One ACTIVE reservation per unit (partial unique index).
- `expiryDate > collectionDate` (check constraint).
- Units can only be issued after release and while reserved by the issuing party.
- Cross-tenant foreign keys are prevented by composite tenant checks in
  application repositories plus RLS policies.
