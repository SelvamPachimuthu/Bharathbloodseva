-- CreateEnum
CREATE TYPE "TenantStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'TRIAL', 'CANCELLED');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INVITED', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'PLATFORM_ADMIN', 'BLOOD_BANK_OWNER', 'BLOOD_BANK_MANAGER', 'INVENTORY_STAFF', 'HOSPITAL_ADMIN', 'HOSPITAL_STAFF', 'CITY_ADMIN', 'DISTRICT_ADMIN', 'DONOR', 'PATIENT');

-- CreateEnum
CREATE TYPE "MembershipScope" AS ENUM ('TENANT', 'BLOOD_BANK', 'HOSPITAL', 'REGION');

-- CreateEnum
CREATE TYPE "FacilityVerificationStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "HospitalType" AS ENUM ('GOVERNMENT', 'PRIVATE', 'TRUST', 'MUNICIPAL');

-- CreateEnum
CREATE TYPE "BloodGroup" AS ENUM ('A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE');

-- CreateEnum
CREATE TYPE "BloodComponent" AS ENUM ('WHOLE_BLOOD', 'PACKED_RED_CELLS', 'PLATELET_CONCENTRATE', 'PLATELET_APHERESIS', 'FRESH_FROZEN_PLASMA', 'PLASMA_APHERESIS', 'CRYOPRECIPITATE', 'WHITE_BLOOD_CELLS');

-- CreateEnum
CREATE TYPE "UnitTestingStatus" AS ENUM ('PENDING', 'TESTED_NON_REACTIVE', 'TESTED_REACTIVE', 'INCONCLUSIVE', 'QUARANTINED');

-- CreateEnum
CREATE TYPE "UnitReleaseStatus" AS ENUM ('QUARANTINED', 'RELEASED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "UnitStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'ISSUED', 'EXPIRED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "UnitEventType" AS ENUM ('REGISTERED', 'TESTED', 'RELEASED', 'QUARANTINED', 'RESERVED', 'RESERVATION_CANCELLED', 'ISSUED', 'RETURNED', 'EXPIRED', 'DISCARDED', 'TRANSFERRED', 'ADJUSTED');

-- CreateEnum
CREATE TYPE "ReservationTargetType" AS ENUM ('EMERGENCY_REQUEST', 'HOSPITAL_REQUEST', 'PATIENT');

-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'FULFILLED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "EmergencyRequesterType" AS ENUM ('PATIENT', 'HOSPITAL_REPRESENTATIVE', 'PUBLIC_USER');

-- CreateEnum
CREATE TYPE "EmergencyUrgency" AS ENUM ('CRITICAL', 'URGENT', 'ROUTINE');

-- CreateEnum
CREATE TYPE "EmergencyRequestStatus" AS ENUM ('SUBMITTED', 'VERIFIED', 'SEARCHING', 'CONFIRMED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'UNFULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "FacilityResponseStatus" AS ENUM ('NOTIFIED', 'AVAILABLE', 'UNAVAILABLE', 'RESERVED', 'NO_RESPONSE');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'PUSH', 'SMS', 'EMAIL');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'READ');

-- CreateEnum
CREATE TYPE "ConsentScope" AS ENUM ('EMERGENCY_CONTACT', 'DONATION_HISTORY', 'RESEARCH', 'MARKETING');

-- CreateEnum
CREATE TYPE "ConsentAction" AS ENUM ('GRANTED', 'REVOKED');

-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('SCREENED', 'COLLECTED', 'COMPLETED', 'DEFERRED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "IntegrationType" AS ENUM ('ERAKTKOSH', 'FCM', 'SMS', 'EMAIL', 'MAPS', 'CENTRAL_BILLING');

-- CreateEnum
CREATE TYPE "IntegrationStatus" AS ENUM ('DISCONNECTED', 'PENDING_AUTHORIZATION', 'CONNECTED', 'ERROR', 'DISABLED');

-- CreateEnum
CREATE TYPE "EmergencyEventType" AS ENUM ('SUBMITTED', 'VERIFIED', 'REJECTED', 'SEARCH_STARTED', 'FACILITY_NOTIFIED', 'FACILITY_CONFIRMED', 'FACILITY_DECLINED', 'RESERVATION_CREATED', 'PARTIAL_ISSUED', 'FULFILLED', 'CANCELLED', 'EXPIRED', 'UNFULFILLED', 'NOTE');

-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "centralTenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "TenantStatus" NOT NULL DEFAULT 'ACTIVE',
    "productSlug" TEXT NOT NULL DEFAULT 'raktasetu',
    "settings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "centralUserId" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "fullName" TEXT NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "locale" TEXT NOT NULL DEFAULT 'en-IN',
    "avatarUrl" TEXT,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'android',
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memberships" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "scope" "MembershipScope" NOT NULL DEFAULT 'TENANT',
    "facilityId" TEXT,
    "regionCityId" TEXT,
    "regionDistrictId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_events" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "externalId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceMonthly" DECIMAL(12,2) NOT NULL,
    "priceYearly" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "features" JSONB NOT NULL,
    "limits" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "externalSubscriptionId" TEXT,
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "trialEndsAt" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_connections" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "type" "IntegrationType" NOT NULL,
    "status" "IntegrationStatus" NOT NULL DEFAULT 'DISCONNECTED',
    "config" JSONB,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_states" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "region_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_districts" (
    "id" TEXT NOT NULL,
    "stateId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,

    CONSTRAINT "region_districts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_cities" (
    "id" TEXT NOT NULL,
    "districtId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "region_cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pin_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,

    CONSTRAINT "pin_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blood_banks" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "licenseNumber" TEXT NOT NULL,
    "licenseExpiry" TIMESTAMP(3),
    "ownerUserId" TEXT,
    "cityId" TEXT NOT NULL,
    "pinCode" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "phone" TEXT NOT NULL,
    "emergencyPhone" TEXT,
    "email" TEXT NOT NULL,
    "website" TEXT,
    "operatingHours" TEXT,
    "services" "BloodComponent"[],
    "verificationStatus" "FacilityVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "rejectionReason" TEXT,
    "dataFreshnessAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blood_banks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_thresholds" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "bloodGroup" "BloodGroup" NOT NULL,
    "component" "BloodComponent" NOT NULL,
    "minimumUnits" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_thresholds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hospitals" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "type" "HospitalType" NOT NULL,
    "ownerUserId" TEXT,
    "cityId" TEXT NOT NULL,
    "pinCode" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "phone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "website" TEXT,
    "hasBloodStorage" BOOLEAN NOT NULL DEFAULT false,
    "beds" INTEGER,
    "verificationStatus" "FacilityVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "rejectionReason" TEXT,
    "dataFreshnessAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hospitals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donor_profiles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bloodGroup" "BloodGroup" NOT NULL,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "gender" TEXT NOT NULL,
    "weightKg" DECIMAL(5,2),
    "cityId" TEXT,
    "pinCode" TEXT,
    "lastDonationAt" TIMESTAMP(3),
    "nextEligibleAt" TIMESTAMP(3),
    "totalDonations" INTEGER NOT NULL DEFAULT 0,
    "isEligible" BOOLEAN NOT NULL DEFAULT true,
    "emergencyContactable" BOOLEAN NOT NULL DEFAULT false,
    "medicalNotesEnc" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donor_consent_events" (
    "id" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "scope" "ConsentScope" NOT NULL,
    "action" "ConsentAction" NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donor_consent_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "donations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "bloodGroup" "BloodGroup" NOT NULL,
    "component" "BloodComponent" NOT NULL,
    "status" "DonationStatus" NOT NULL DEFAULT 'COLLECTED',
    "volumeMl" INTEGER NOT NULL DEFAULT 450,
    "donatedAt" TIMESTAMP(3) NOT NULL,
    "collectionStaffId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "donations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blood_batches" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "driveName" TEXT,
    "collectedAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blood_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blood_units" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "uniqueUnitId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "batchId" TEXT,
    "donationId" TEXT,
    "bloodGroup" "BloodGroup" NOT NULL,
    "component" "BloodComponent" NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "testingStatus" "UnitTestingStatus" NOT NULL DEFAULT 'PENDING',
    "testedAt" TIMESTAMP(3),
    "releaseStatus" "UnitReleaseStatus" NOT NULL DEFAULT 'QUARANTINED',
    "releasedAt" TIMESTAMP(3),
    "status" "UnitStatus" NOT NULL DEFAULT 'AVAILABLE',
    "storageLocation" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "blood_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_events" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "eventType" "UnitEventType" NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorUserId" TEXT,
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reservations" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "emergencyRequestId" TEXT,
    "targetType" "ReservationTargetType" NOT NULL,
    "hospitalId" TEXT,
    "reservedByUserId" TEXT,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issuances" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "reservationId" TEXT,
    "hospitalId" TEXT,
    "issuedToReferenceEnc" TEXT,
    "issuedByUserId" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "externalCrossMatchRef" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issuances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hospital_stock_units" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "issuanceId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "UnitStatus" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,

    CONSTRAINT "hospital_stock_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_snapshots" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "bloodGroup" "BloodGroup" NOT NULL,
    "component" "BloodComponent" NOT NULL,
    "availableUnits" INTEGER NOT NULL,
    "reservedUnits" INTEGER NOT NULL,
    "expiringIn7Days" INTEGER NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_requests" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "requesterUserId" TEXT NOT NULL,
    "requesterType" "EmergencyRequesterType" NOT NULL,
    "hospitalId" TEXT,
    "patientNameEnc" TEXT NOT NULL,
    "patientAge" INTEGER,
    "patientGender" TEXT,
    "bloodGroup" "BloodGroup" NOT NULL,
    "component" "BloodComponent" NOT NULL,
    "unitsRequired" INTEGER NOT NULL,
    "fulfilledUnits" INTEGER NOT NULL DEFAULT 0,
    "urgency" "EmergencyUrgency" NOT NULL,
    "cityId" TEXT NOT NULL,
    "pinCode" TEXT,
    "contactPhoneEnc" TEXT NOT NULL,
    "clinicalNotesEnc" TEXT,
    "supportingDocumentKey" TEXT,
    "status" "EmergencyRequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "slaDueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "emergency_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facility_responses" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "facilityId" TEXT NOT NULL,
    "hospitalId" TEXT,
    "status" "FacilityResponseStatus" NOT NULL DEFAULT 'NOTIFIED',
    "unitsConfirmed" INTEGER NOT NULL DEFAULT 0,
    "respondedByUserId" TEXT,
    "respondedAt" TIMESTAMP(3),
    "reservationId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "facility_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emergency_request_events" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "eventType" "EmergencyEventType" NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "actorUserId" TEXT,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emergency_request_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "userId" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'QUEUED',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "metadata" JSONB,
    "providerRef" TEXT,
    "sentAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "prevHash" TEXT,
    "hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_centralTenantId_key" ON "tenants"("centralTenantId");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE INDEX "tenants_status_idx" ON "tenants"("status");

-- CreateIndex
CREATE UNIQUE INDEX "users_centralUserId_key" ON "users"("centralUserId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE UNIQUE INDEX "device_tokens_token_key" ON "device_tokens"("token");

-- CreateIndex
CREATE INDEX "device_tokens_userId_idx" ON "device_tokens"("userId");

-- CreateIndex
CREATE INDEX "memberships_userId_idx" ON "memberships"("userId");

-- CreateIndex
CREATE INDEX "memberships_tenantId_role_idx" ON "memberships"("tenantId", "role");

-- CreateIndex
CREATE INDEX "memberships_facilityId_idx" ON "memberships"("facilityId");

-- CreateIndex
CREATE UNIQUE INDEX "memberships_tenantId_userId_role_scope_facilityId_regionCit_key" ON "memberships"("tenantId", "userId", "role", "scope", "facilityId", "regionCityId", "regionDistrictId");

-- CreateIndex
CREATE UNIQUE INDEX "billing_events_externalId_key" ON "billing_events"("externalId");

-- CreateIndex
CREATE INDEX "billing_events_processedAt_idx" ON "billing_events"("processedAt");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_externalSubscriptionId_key" ON "subscriptions"("externalSubscriptionId");

-- CreateIndex
CREATE INDEX "subscriptions_tenantId_status_idx" ON "subscriptions"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "integration_connections_tenantId_type_key" ON "integration_connections"("tenantId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "region_states_code_key" ON "region_states"("code");

-- CreateIndex
CREATE INDEX "region_districts_stateId_idx" ON "region_districts"("stateId");

-- CreateIndex
CREATE UNIQUE INDEX "region_districts_stateId_name_key" ON "region_districts"("stateId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "region_cities_slug_key" ON "region_cities"("slug");

-- CreateIndex
CREATE INDEX "region_cities_districtId_idx" ON "region_cities"("districtId");

-- CreateIndex
CREATE INDEX "region_cities_name_idx" ON "region_cities"("name");

-- CreateIndex
CREATE INDEX "pin_codes_code_idx" ON "pin_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "pin_codes_code_cityId_key" ON "pin_codes"("code", "cityId");

-- CreateIndex
CREATE UNIQUE INDEX "blood_banks_slug_key" ON "blood_banks"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "blood_banks_registrationNumber_key" ON "blood_banks"("registrationNumber");

-- CreateIndex
CREATE INDEX "blood_banks_tenantId_idx" ON "blood_banks"("tenantId");

-- CreateIndex
CREATE INDEX "blood_banks_cityId_verificationStatus_idx" ON "blood_banks"("cityId", "verificationStatus");

-- CreateIndex
CREATE INDEX "blood_banks_pinCode_idx" ON "blood_banks"("pinCode");

-- CreateIndex
CREATE INDEX "blood_banks_verificationStatus_idx" ON "blood_banks"("verificationStatus");

-- CreateIndex
CREATE INDEX "stock_thresholds_tenantId_idx" ON "stock_thresholds"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_thresholds_facilityId_bloodGroup_component_key" ON "stock_thresholds"("facilityId", "bloodGroup", "component");

-- CreateIndex
CREATE UNIQUE INDEX "hospitals_slug_key" ON "hospitals"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "hospitals_registrationNumber_key" ON "hospitals"("registrationNumber");

-- CreateIndex
CREATE INDEX "hospitals_tenantId_idx" ON "hospitals"("tenantId");

-- CreateIndex
CREATE INDEX "hospitals_cityId_verificationStatus_idx" ON "hospitals"("cityId", "verificationStatus");

-- CreateIndex
CREATE INDEX "hospitals_verificationStatus_idx" ON "hospitals"("verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "donor_profiles_userId_key" ON "donor_profiles"("userId");

-- CreateIndex
CREATE INDEX "donor_profiles_bloodGroup_cityId_idx" ON "donor_profiles"("bloodGroup", "cityId");

-- CreateIndex
CREATE INDEX "donor_profiles_isEligible_emergencyContactable_idx" ON "donor_profiles"("isEligible", "emergencyContactable");

-- CreateIndex
CREATE INDEX "donor_consent_events_donorId_scope_createdAt_idx" ON "donor_consent_events"("donorId", "scope", "createdAt");

-- CreateIndex
CREATE INDEX "donations_donorId_donatedAt_idx" ON "donations"("donorId", "donatedAt");

-- CreateIndex
CREATE INDEX "donations_facilityId_donatedAt_idx" ON "donations"("facilityId", "donatedAt");

-- CreateIndex
CREATE INDEX "blood_batches_tenantId_idx" ON "blood_batches"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "blood_batches_facilityId_batchNumber_key" ON "blood_batches"("facilityId", "batchNumber");

-- CreateIndex
CREATE UNIQUE INDEX "blood_units_uniqueUnitId_key" ON "blood_units"("uniqueUnitId");

-- CreateIndex
CREATE INDEX "blood_units_tenantId_idx" ON "blood_units"("tenantId");

-- CreateIndex
CREATE INDEX "blood_units_facilityId_status_idx" ON "blood_units"("facilityId", "status");

-- CreateIndex
CREATE INDEX "blood_units_bloodGroup_component_status_idx" ON "blood_units"("bloodGroup", "component", "status");

-- CreateIndex
CREATE INDEX "blood_units_expiryDate_status_idx" ON "blood_units"("expiryDate", "status");

-- CreateIndex
CREATE INDEX "blood_units_releaseStatus_testingStatus_idx" ON "blood_units"("releaseStatus", "testingStatus");

-- CreateIndex
CREATE INDEX "unit_events_unitId_createdAt_idx" ON "unit_events"("unitId", "createdAt");

-- CreateIndex
CREATE INDEX "reservations_tenantId_status_idx" ON "reservations"("tenantId", "status");

-- CreateIndex
CREATE INDEX "reservations_unitId_status_idx" ON "reservations"("unitId", "status");

-- CreateIndex
CREATE INDEX "reservations_emergencyRequestId_idx" ON "reservations"("emergencyRequestId");

-- CreateIndex
CREATE INDEX "reservations_expiresAt_status_idx" ON "reservations"("expiresAt", "status");

-- CreateIndex
CREATE UNIQUE INDEX "issuances_reservationId_key" ON "issuances"("reservationId");

-- CreateIndex
CREATE INDEX "issuances_tenantId_issuedAt_idx" ON "issuances"("tenantId", "issuedAt");

-- CreateIndex
CREATE INDEX "issuances_hospitalId_idx" ON "issuances"("hospitalId");

-- CreateIndex
CREATE UNIQUE INDEX "hospital_stock_units_unitId_key" ON "hospital_stock_units"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "hospital_stock_units_issuanceId_key" ON "hospital_stock_units"("issuanceId");

-- CreateIndex
CREATE INDEX "hospital_stock_units_hospitalId_status_idx" ON "hospital_stock_units"("hospitalId", "status");

-- CreateIndex
CREATE INDEX "inventory_snapshots_tenantId_capturedAt_idx" ON "inventory_snapshots"("tenantId", "capturedAt");

-- CreateIndex
CREATE INDEX "inventory_snapshots_cityId_bloodGroup_component_capturedAt_idx" ON "inventory_snapshots"("cityId", "bloodGroup", "component", "capturedAt");

-- CreateIndex
CREATE INDEX "inventory_snapshots_facilityId_capturedAt_idx" ON "inventory_snapshots"("facilityId", "capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "emergency_requests_requestNumber_key" ON "emergency_requests"("requestNumber");

-- CreateIndex
CREATE INDEX "emergency_requests_tenantId_status_idx" ON "emergency_requests"("tenantId", "status");

-- CreateIndex
CREATE INDEX "emergency_requests_cityId_bloodGroup_status_idx" ON "emergency_requests"("cityId", "bloodGroup", "status");

-- CreateIndex
CREATE INDEX "emergency_requests_requesterUserId_idx" ON "emergency_requests"("requesterUserId");

-- CreateIndex
CREATE INDEX "emergency_requests_urgency_status_idx" ON "emergency_requests"("urgency", "status");

-- CreateIndex
CREATE INDEX "facility_responses_tenantId_status_idx" ON "facility_responses"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "facility_responses_requestId_facilityId_key" ON "facility_responses"("requestId", "facilityId");

-- CreateIndex
CREATE INDEX "emergency_request_events_requestId_createdAt_idx" ON "emergency_request_events"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "notifications_status_channel_idx" ON "notifications"("status", "channel");

-- CreateIndex
CREATE INDEX "audit_logs_tenantId_createdAt_idx" ON "audit_logs"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorUserId_createdAt_idx" ON "audit_logs"("actorUserId", "createdAt");

-- AddForeignKey
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_events" ADD CONSTRAINT "billing_events_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "region_districts" ADD CONSTRAINT "region_districts_stateId_fkey" FOREIGN KEY ("stateId") REFERENCES "region_states"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "region_cities" ADD CONSTRAINT "region_cities_districtId_fkey" FOREIGN KEY ("districtId") REFERENCES "region_districts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pin_codes" ADD CONSTRAINT "pin_codes_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "region_cities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_banks" ADD CONSTRAINT "blood_banks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_banks" ADD CONSTRAINT "blood_banks_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "region_cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_thresholds" ADD CONSTRAINT "stock_thresholds_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospitals" ADD CONSTRAINT "hospitals_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospitals" ADD CONSTRAINT "hospitals_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "region_cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_profiles" ADD CONSTRAINT "donor_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_profiles" ADD CONSTRAINT "donor_profiles_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "region_cities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donor_consent_events" ADD CONSTRAINT "donor_consent_events_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "donor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "donations" ADD CONSTRAINT "donations_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "donor_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_batches" ADD CONSTRAINT "blood_batches_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_units" ADD CONSTRAINT "blood_units_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_units" ADD CONSTRAINT "blood_units_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "blood_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_units" ADD CONSTRAINT "blood_units_donationId_fkey" FOREIGN KEY ("donationId") REFERENCES "donations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "blood_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "blood_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_emergencyRequestId_fkey" FOREIGN KEY ("emergencyRequestId") REFERENCES "emergency_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_reservedByUserId_fkey" FOREIGN KEY ("reservedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "blood_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "reservations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issuances" ADD CONSTRAINT "issuances_issuedByUserId_fkey" FOREIGN KEY ("issuedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospital_stock_units" ADD CONSTRAINT "hospital_stock_units_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "hospitals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospital_stock_units" ADD CONSTRAINT "hospital_stock_units_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "blood_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hospital_stock_units" ADD CONSTRAINT "hospital_stock_units_issuanceId_fkey" FOREIGN KEY ("issuanceId") REFERENCES "issuances"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_snapshots" ADD CONSTRAINT "inventory_snapshots_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_requests" ADD CONSTRAINT "emergency_requests_requesterUserId_fkey" FOREIGN KEY ("requesterUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_requests" ADD CONSTRAINT "emergency_requests_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_requests" ADD CONSTRAINT "emergency_requests_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "region_cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facility_responses" ADD CONSTRAINT "facility_responses_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "emergency_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facility_responses" ADD CONSTRAINT "facility_responses_facilityId_fkey" FOREIGN KEY ("facilityId") REFERENCES "blood_banks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facility_responses" ADD CONSTRAINT "facility_responses_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "hospitals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_request_events" ADD CONSTRAINT "emergency_request_events_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "emergency_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
