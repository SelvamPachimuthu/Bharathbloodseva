-- RaktaSetu database hardening
-- Apply after `prisma migrate deploy` (or append to the initial migration).
-- These invariants cannot be expressed in the Prisma schema alone.

-- ── 1. One ACTIVE reservation per unit (hard oversell guard) ────────────────
CREATE UNIQUE INDEX IF NOT EXISTS one_active_reservation_per_unit
  ON reservations ("unitId")
  WHERE status = 'ACTIVE';

-- ── 2. Emergency request number sequence ───────────────────────────────────
CREATE SEQUENCE IF NOT EXISTS emergency_request_number_seq START WITH 1000;
-- Never collide with existing request numbers (e.g. seeded demo data).
SELECT setval(
  'emergency_request_number_seq',
  GREATEST(
    (SELECT COALESCE(MAX(NULLIF(regexp_replace("requestNumber", '\D', '', 'g'), '')::bigint), 0) FROM emergency_requests),
    1000
  ),
  true
);
-- The API role needs USAGE; grant in deployment:
-- GRANT USAGE, SELECT ON SEQUENCE emergency_request_number_seq TO raktasetu_app;

-- ── 3. Domain check constraints ─────────────────────────────────────────────
ALTER TABLE blood_units
  DROP CONSTRAINT IF EXISTS blood_units_expiry_after_collection;
ALTER TABLE blood_units
  ADD CONSTRAINT blood_units_expiry_after_collection
  CHECK ("expiryDate" > "collectionDate");

ALTER TABLE emergency_requests
  DROP CONSTRAINT IF EXISTS emergency_requests_units_positive;
ALTER TABLE emergency_requests
  ADD CONSTRAINT emergency_requests_units_positive
  CHECK ("unitsRequired" > 0 AND "fulfilledUnits" >= 0 AND "fulfilledUnits" <= "unitsRequired");

ALTER TABLE reservations
  DROP CONSTRAINT IF EXISTS reservations_expiry_future;
ALTER TABLE reservations
  ADD CONSTRAINT reservations_expiry_future
  CHECK ("expiresAt" > "createdAt");

ALTER TABLE hospital_stock_units
  DROP CONSTRAINT IF EXISTS hospital_stock_units_received;
ALTER TABLE hospital_stock_units
  ADD CONSTRAINT hospital_stock_units_received
  CHECK ("receivedAt" >= '2020-01-01');

-- ── 4. Eligibility view: the single source of truth for availability ───────
CREATE OR REPLACE VIEW eligible_blood_units AS
SELECT
  u.id,
  u."tenantId",
  u."uniqueUnitId",
  u."facilityId",
  b."cityId",
  b.name AS facility_name,
  b."pinCode" AS facility_pin_code,
  u."bloodGroup",
  u.component,
  u."collectionDate",
  u."expiryDate",
  u."storageLocation"
FROM blood_units u
JOIN blood_banks b ON b.id = u."facilityId"
WHERE u."releaseStatus" = 'RELEASED'
  AND u."testingStatus" = 'TESTED_NON_REACTIVE'
  AND u."expiryDate" > now()
  AND u.status = 'AVAILABLE'
  AND b."verificationStatus" = 'VERIFIED'
  AND b."isActive" = true
  AND NOT EXISTS (
    SELECT 1 FROM reservations r
    WHERE r."unitId" = u.id AND r.status = 'ACTIVE'
  );

CREATE OR REPLACE VIEW blood_unit_availability AS
SELECT
  e."tenantId",
  e."facilityId",
  e."cityId",
  e."bloodGroup",
  e.component,
  COUNT(*)::int AS available_units,
  MIN(e."expiryDate") AS nearest_expiry
FROM eligible_blood_units e
GROUP BY e."tenantId", e."facilityId", e."cityId", e."bloodGroup", e.component;

-- ── 5. Audit log is append-only ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION reject_audit_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only (% attempted)', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_no_update_delete ON audit_logs;
CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

DROP TRIGGER IF EXISTS audit_logs_no_truncate ON audit_logs;
CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_mutation();

-- Unit events and emergency events are lifecycle history too.
DROP TRIGGER IF EXISTS unit_events_no_update_delete ON unit_events;
CREATE TRIGGER unit_events_no_update_delete
  BEFORE UPDATE OR DELETE ON unit_events
  FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

DROP TRIGGER IF EXISTS emergency_events_no_update_delete ON emergency_request_events;
CREATE TRIGGER emergency_events_no_update_delete
  BEFORE UPDATE OR DELETE ON emergency_request_events
  FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

DROP TRIGGER IF EXISTS consent_events_no_update_delete ON donor_consent_events;
CREATE TRIGGER consent_events_no_update_delete
  BEFORE UPDATE OR DELETE ON donor_consent_events
  FOR EACH ROW EXECUTE FUNCTION reject_audit_mutation();

-- ── 6. Useful operational indexes ──────────────────────────────────────────
CREATE INDEX IF NOT EXISTS blood_units_eligible_lookup
  ON blood_units ("facilityId", "bloodGroup", component, "expiryDate")
  WHERE status = 'AVAILABLE' AND "releaseStatus" = 'RELEASED';

CREATE INDEX IF NOT EXISTS emergency_requests_open
  ON emergency_requests (urgency, "createdAt")
  WHERE status IN ('SUBMITTED', 'VERIFIED', 'SEARCHING', 'CONFIRMED');

CREATE INDEX IF NOT EXISTS reservations_expiring
  ON reservations ("expiresAt")
  WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS notifications_unread
  ON notifications ("userId", "createdAt")
  WHERE "readAt" IS NULL;
