-- RaktaSetu row-level security (defence in depth)
--
-- Session variables set per transaction by PrismaService:
--   app.tenant_id          tenant uuid
--   app.user_id            user uuid
--   app.region_city_id     city uuid      (city admin)
--   app.region_district_id district uuid  (district admin)
--   app.service_role       'true' for trusted background workers
--
-- The application role (`raktasetu_app`) must not own these tables: an owner
-- bypasses RLS. Migrations run as `raktasetu_owner`.
--
-- Apply after 001_hardening.sql.

-- Prisma maps String ids to TEXT, so these helpers return text.
-- Drop first so the script is re-runnable even if an older version existed.
DROP FUNCTION IF EXISTS app_tenant_id() CASCADE;
DROP FUNCTION IF EXISTS app_user_id() CASCADE;
DROP FUNCTION IF EXISTS app_region_city_id() CASCADE;
DROP FUNCTION IF EXISTS app_region_district_id() CASCADE;

CREATE OR REPLACE FUNCTION app_tenant_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.tenant_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_user_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_region_city_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.region_city_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_region_district_id() RETURNS text AS $$
  SELECT NULLIF(current_setting('app.region_district_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_is_service() RETURNS boolean AS $$
  SELECT coalesce(current_setting('app.service_role', true), '') = 'true';
$$ LANGUAGE sql STABLE;

-- ── Tenant-scoped operational tables ──────────────────────────────────────
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'blood_banks', 'hospitals', 'blood_batches', 'blood_units', 'reservations',
    'issuances', 'inventory_snapshots', 'donations', 'stock_thresholds',
    'facility_responses'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING ("tenantId" = app_tenant_id() OR app_is_service()) WITH CHECK ("tenantId" = app_tenant_id() OR app_is_service())',
      t
    );
  END LOOP;
END;
$$;

-- Public directory: any role may read VERIFIED, active facilities.
DROP POLICY IF EXISTS verified_public_read ON blood_banks;
CREATE POLICY verified_public_read ON blood_banks
  FOR SELECT
  USING ("verificationStatus" = 'VERIFIED' AND "isActive" = true);

DROP POLICY IF EXISTS verified_public_read ON hospitals;
CREATE POLICY verified_public_read ON hospitals
  FOR SELECT
  USING ("verificationStatus" = 'VERIFIED' AND "isActive" = true);

-- ── Emergency requests ───────────────────────────────────────────────────
ALTER TABLE emergency_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS emergency_requests_tenant ON emergency_requests;
CREATE POLICY emergency_requests_tenant ON emergency_requests
  USING ("tenantId" = app_tenant_id() OR app_is_service())
  WITH CHECK ("tenantId" = app_tenant_id() OR app_is_service());

DROP POLICY IF EXISTS emergency_requests_region_read ON emergency_requests;
CREATE POLICY emergency_requests_region_read ON emergency_requests
  FOR SELECT
  USING (
    (app_region_city_id() IS NOT NULL AND "cityId" = app_region_city_id())
    OR (
      app_region_district_id() IS NOT NULL
      AND "cityId" IN (SELECT id FROM region_cities WHERE "districtId" = app_region_district_id())
    )
  );

DROP POLICY IF EXISTS emergency_requests_own_read ON emergency_requests;
CREATE POLICY emergency_requests_own_read ON emergency_requests
  FOR SELECT
  USING ("requesterUserId" = app_user_id());

-- ── User-owned data ──────────────────────────────────────────────────────
ALTER TABLE donor_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS donor_profiles_own ON donor_profiles;
CREATE POLICY donor_profiles_own ON donor_profiles
  USING ("userId" = app_user_id() OR app_is_service())
  WITH CHECK ("userId" = app_user_id() OR app_is_service());

ALTER TABLE donor_consent_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS donor_consent_own ON donor_consent_events;
CREATE POLICY donor_consent_own ON donor_consent_events
  USING (
    app_is_service()
    OR "donorId" IN (SELECT id FROM donor_profiles WHERE "userId" = app_user_id())
  )
  WITH CHECK (
    app_is_service()
    OR "donorId" IN (SELECT id FROM donor_profiles WHERE "userId" = app_user_id())
  );

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notifications_own ON notifications;
CREATE POLICY notifications_own ON notifications
  USING ("userId" = app_user_id() OR app_is_service())
  WITH CHECK ("userId" = app_user_id() OR app_is_service());

-- ── Audit logs: tenant read, append-only ─────────────────────────────────
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_logs_tenant_read ON audit_logs;
CREATE POLICY audit_logs_tenant_read ON audit_logs
  FOR SELECT
  USING ("tenantId" = app_tenant_id() OR app_is_service());

DROP POLICY IF EXISTS audit_logs_append ON audit_logs;
CREATE POLICY audit_logs_append ON audit_logs
  FOR INSERT
  WITH CHECK (app_is_service() OR "tenantId" IS NULL OR "tenantId" = app_tenant_id());

-- ── Tenant table ─────────────────────────────────────────────────────────
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenants_isolation ON tenants;
CREATE POLICY tenants_isolation ON tenants
  USING (id = app_tenant_id() OR app_is_service());

-- ── Append-only grants ───────────────────────────────────────────────────
-- In deployment, grant INSERT on append-only tables to the app role:
--   GRANT INSERT ON audit_logs, unit_events, emergency_request_events,
--     donor_consent_events TO raktasetu_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON unit_events FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON emergency_request_events FROM PUBLIC;
REVOKE UPDATE, DELETE, TRUNCATE ON donor_consent_events FROM PUBLIC;
