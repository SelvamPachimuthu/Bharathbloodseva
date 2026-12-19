import {
  PrismaClient,
  BloodComponent,
  BloodGroup,
  EmergencyRequesterType,
  EmergencyUrgency,
  FacilityVerificationStatus,
  HospitalType,
  MembershipScope,
  Role,
  TenantStatus,
  UnitReleaseStatus,
  UnitStatus,
  UnitTestingStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

async function main() {
  console.log('Seeding RaktaSetu…');

  // ── Subscription plans (pricing for this product) ────────────────────────
  const starter = await prisma.subscriptionPlan.upsert({
    where: { code: 'starter' },
    update: {},
    create: {
      code: 'starter',
      name: 'Starter',
      description: 'Single blood bank or hospital, core inventory and requests.',
      priceMonthly: 2499,
      priceYearly: 24990,
      features: { facilities: 1, emergencyRequests: true, mobileApp: true },
      limits: { facilities: 1, users: 15, units: 5000 },
    },
  });

  const network = await prisma.subscriptionPlan.upsert({
    where: { code: 'network' },
    update: {},
    create: {
      code: 'network',
      name: 'Network',
      description: 'Multi-facility blood bank networks and hospital groups.',
      priceMonthly: 7999,
      priceYearly: 79990,
      features: { facilities: 10, emergencyRequests: true, analytics: true, api: true },
      limits: { facilities: 10, users: 150, units: 100000 },
    },
  });

  await prisma.subscriptionPlan.upsert({
    where: { code: 'enterprise' },
    update: {},
    create: {
      code: 'enterprise',
      name: 'Enterprise',
      description: 'State-wide and government deployments with SLA.',
      priceMonthly: 24999,
      priceYearly: 249990,
      features: { facilities: 100, emergencyRequests: true, analytics: true, api: true, sso: true },
      limits: { facilities: 100, users: 2000, units: 1000000 },
    },
  });

  // ── Geography ────────────────────────────────────────────────────────────
  const tn = await prisma.regionState.upsert({
    where: { code: 'TN' },
    update: {},
    create: { name: 'Tamil Nadu', code: 'TN' },
  });
  const ka = await prisma.regionState.upsert({
    where: { code: 'KA' },
    update: {},
    create: { name: 'Karnataka', code: 'KA' },
  });

  const chennaiDistrict = await prisma.regionDistrict.upsert({
    where: { stateId_name: { stateId: tn.id, name: 'Chennai' } },
    update: {},
    create: { stateId: tn.id, name: 'Chennai', code: 'CHN' },
  });
  const coimbatoreDistrict = await prisma.regionDistrict.upsert({
    where: { stateId_name: { stateId: tn.id, name: 'Coimbatore' } },
    update: {},
    create: { stateId: tn.id, name: 'Coimbatore', code: 'CBE' },
  });
  const bengaluruDistrict = await prisma.regionDistrict.upsert({
    where: { stateId_name: { stateId: ka.id, name: 'Bengaluru Urban' } },
    update: {},
    create: { stateId: ka.id, name: 'Bengaluru Urban', code: 'BLR' },
  });

  const chennai = await prisma.regionCity.upsert({
    where: { slug: 'chennai' },
    update: {},
    create: {
      districtId: chennaiDistrict.id,
      name: 'Chennai',
      slug: 'chennai',
      latitude: 13.0827,
      longitude: 80.2707,
    },
  });
  const coimbatore = await prisma.regionCity.upsert({
    where: { slug: 'coimbatore' },
    update: {},
    create: {
      districtId: coimbatoreDistrict.id,
      name: 'Coimbatore',
      slug: 'coimbatore',
      latitude: 11.0168,
      longitude: 76.9558,
    },
  });
  const bengaluru = await prisma.regionCity.upsert({
    where: { slug: 'bengaluru' },
    update: {},
    create: {
      districtId: bengaluruDistrict.id,
      name: 'Bengaluru',
      slug: 'bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
    },
  });

  for (const [code, cityId] of [
    ['600001', chennai.id],
    ['600020', chennai.id],
    ['641001', coimbatore.id],
    ['560001', bengaluru.id],
  ] as const) {
    const city = cityId === chennai.id ? chennai : cityId === coimbatore.id ? coimbatore : bengaluru;
    await prisma.pinCode.upsert({
      where: { code_cityId: { code, cityId: city.id } },
      update: {},
      create: { code, cityId: city.id },
    });
  }

  // ── Tenant + users (central identity projections) ──────────────────────
  const tenant = await prisma.tenant.upsert({
    where: { centralTenantId: 'central-tenant-demo' },
    update: {},
    create: {
      centralTenantId: 'central-tenant-demo',
      name: 'Chennai Blood Network',
      slug: 'chennai-blood-network',
      status: TenantStatus.ACTIVE,
    },
  });

  const user = (centralUserId: string, fullName: string, email: string) =>
    prisma.user.upsert({
      where: { centralUserId },
      update: {},
      create: { centralUserId, fullName, email, status: 'ACTIVE' },
    });

  const superAdmin = await user('central-super-admin', 'Central Super Admin', 'superadmin@raktasetu.example');
  const platformAdmin = await user('central-platform-admin', 'Priya Raman', 'admin@raktasetu.example');
  const bankOwner = await user('central-bank-owner', 'Dr. Arjun Mehta', 'owner@chennaiblood.example');
  const bankManager = await user('central-bank-manager', 'Kavitha Sundaram', 'manager@chennaiblood.example');
  const inventoryStaff = await user('central-inventory-staff', 'Rahul Nair', 'inventory@chennaiblood.example');
  const hospitalAdmin = await user('central-hospital-admin', 'Dr. Meera Krishnan', 'admin@ggh.example');
  const cityAdmin = await user('central-city-admin', 'S. Prakash', 'cityadmin@chennai.example');
  const donorUser = await user('central-donor-1', 'Ananya Iyer', 'donor1@example.com');
  const patientUser = await user('central-patient-1', 'Ravi Kumar', 'patient1@example.com');

  // Nullable columns make the compound unique unsuitable for upsert (NULL !=
  // NULL in PostgreSQL), so find-or-create explicitly.
  const membership = async (
    userId: string,
    role: Role,
    scope: MembershipScope,
    facilityId?: string,
    regionCityId?: string,
  ) => {
    const existing = await prisma.membership.findFirst({
      where: { tenantId: tenant.id, userId, role, scope, facilityId: facilityId ?? null, regionCityId: regionCityId ?? null },
    });
    if (existing) return existing;
    return prisma.membership.create({
      data: { tenantId: tenant.id, userId, role, scope, facilityId, regionCityId },
    });
  };

  await membership(superAdmin.id, Role.SUPER_ADMIN, MembershipScope.TENANT);
  await membership(platformAdmin.id, Role.PLATFORM_ADMIN, MembershipScope.TENANT);
  await membership(cityAdmin.id, Role.CITY_ADMIN, MembershipScope.REGION, undefined, chennai.id);
  await membership(donorUser.id, Role.DONOR, MembershipScope.TENANT);
  await membership(patientUser.id, Role.PATIENT, MembershipScope.TENANT);

  // ── Facilities ──────────────────────────────────────────────────────────
  const centralBank = await prisma.bloodBank.upsert({
    where: { registrationNumber: 'TN-BB-0001' },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Chennai Central Blood Bank',
      slug: 'chennai-central-blood-bank',
      registrationNumber: 'TN-BB-0001',
      licenseNumber: 'CDSCO/TN/BB/2024/001',
      licenseExpiry: new Date(Date.now() + 365 * DAY),
      ownerUserId: bankOwner.id,
      cityId: chennai.id,
      pinCode: '600001',
      addressLine: '12, Poonamallee High Road, Egmore',
      latitude: 13.0789,
      longitude: 80.2609,
      phone: '+914428551234',
      emergencyPhone: '+919840012345',
      email: 'contact@chennaiblood.example',
      operatingHours: '24x7',
      services: [
        BloodComponent.WHOLE_BLOOD,
        BloodComponent.PACKED_RED_CELLS,
        BloodComponent.FRESH_FROZEN_PLASMA,
        BloodComponent.PLATELET_CONCENTRATE,
      ],
      verificationStatus: FacilityVerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      verifiedByUserId: platformAdmin.id,
      dataFreshnessAt: new Date(),
    },
  });

  const adyarBank = await prisma.bloodBank.upsert({
    where: { registrationNumber: 'TN-BB-0002' },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Adyar Community Blood Centre',
      slug: 'adyar-community-blood-centre',
      registrationNumber: 'TN-BB-0002',
      licenseNumber: 'CDSCO/TN/BB/2024/002',
      cityId: chennai.id,
      pinCode: '600020',
      addressLine: '45, Sardar Patel Road, Adyar',
      latitude: 13.0012,
      longitude: 80.2565,
      phone: '+914424401234',
      email: 'contact@adyarblood.example',
      services: [BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RED_CELLS],
      verificationStatus: FacilityVerificationStatus.UNDER_REVIEW,
    },
  });

  const coimbatoreBank = await prisma.bloodBank.upsert({
    where: { registrationNumber: 'TN-BB-0003' },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Kovai Life Blood Bank',
      slug: 'kovai-life-blood-bank',
      registrationNumber: 'TN-BB-0003',
      licenseNumber: 'CDSCO/TN/BB/2023/110',
      cityId: coimbatore.id,
      pinCode: '641001',
      addressLine: '7, Oppanakara Street',
      phone: '+914224401234',
      email: 'contact@kovaiblood.example',
      services: [BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RED_CELLS, BloodComponent.FRESH_FROZEN_PLASMA],
      verificationStatus: FacilityVerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      verifiedByUserId: platformAdmin.id,
      dataFreshnessAt: new Date(Date.now() - 2 * DAY),
    },
  });

  await prisma.bloodBank.upsert({
    where: { registrationNumber: 'KA-BB-0001' },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Bengaluru Red Cross Blood Bank',
      slug: 'bengaluru-red-cross-blood-bank',
      registrationNumber: 'KA-BB-0001',
      licenseNumber: 'CDSCO/KA/BB/2024/045',
      cityId: bengaluru.id,
      pinCode: '560001',
      addressLine: '1, Race Course Road',
      phone: '+918022201234',
      email: 'contact@blrredcross.example',
      services: [BloodComponent.WHOLE_BLOOD, BloodComponent.PACKED_RED_CELLS],
      verificationStatus: FacilityVerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      verifiedByUserId: platformAdmin.id,
      dataFreshnessAt: new Date(),
    },
  });

  await membership(bankOwner.id, Role.BLOOD_BANK_OWNER, MembershipScope.BLOOD_BANK, centralBank.id);
  await membership(bankManager.id, Role.BLOOD_BANK_MANAGER, MembershipScope.BLOOD_BANK, centralBank.id);
  await membership(inventoryStaff.id, Role.INVENTORY_STAFF, MembershipScope.BLOOD_BANK, centralBank.id);

  const hospital = await prisma.hospital.upsert({
    where: { registrationNumber: 'TN-HOSP-0001' },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Government General Hospital',
      slug: 'government-general-hospital-chennai',
      registrationNumber: 'TN-HOSP-0001',
      type: HospitalType.GOVERNMENT,
      cityId: chennai.id,
      pinCode: '600003',
      addressLine: 'Park Town, Chennai',
      latitude: 13.0826,
      longitude: 80.2756,
      phone: '+914425301234',
      email: 'admin@ggh.example',
      hasBloodStorage: true,
      beds: 2600,
      verificationStatus: FacilityVerificationStatus.VERIFIED,
      verifiedAt: new Date(),
      verifiedByUserId: platformAdmin.id,
      dataFreshnessAt: new Date(),
    },
  });

  await membership(hospitalAdmin.id, Role.HOSPITAL_ADMIN, MembershipScope.HOSPITAL, hospital.id);

  // ── Subscription ────────────────────────────────────────────────────────
  await prisma.subscription.upsert({
    where: { externalSubscriptionId: 'sub_demo_raktasetu_001' },
    update: {},
    create: {
      tenantId: tenant.id,
      planId: network.id,
      status: 'ACTIVE',
      externalSubscriptionId: 'sub_demo_raktasetu_001',
      currentPeriodStart: new Date(Date.now() - 10 * DAY),
      currentPeriodEnd: new Date(Date.now() + 20 * DAY),
    },
  });

  // ── Donor ───────────────────────────────────────────────────────────────
  const donor = await prisma.donorProfile.upsert({
    where: { userId: donorUser.id },
    update: {},
    create: {
      userId: donorUser.id,
      bloodGroup: BloodGroup.O_POSITIVE,
      dateOfBirth: new Date('1996-04-12'),
      gender: 'FEMALE',
      weightKg: 54,
      cityId: chennai.id,
      pinCode: '600020',
      lastDonationAt: new Date(Date.now() - 120 * DAY),
      nextEligibleAt: new Date(Date.now() + 60 * DAY),
      totalDonations: 4,
      isEligible: false,
      emergencyContactable: true,
    },
  });

  for (const scope of ['EMERGENCY_CONTACT', 'DONATION_HISTORY'] as const) {
    const existing = await prisma.donorConsentEvent.findFirst({
      where: { donorId: donor.id, scope },
    });
    if (!existing) {
      await prisma.donorConsentEvent.create({
        data: { donorId: donor.id, scope, action: 'GRANTED', ipAddress: '127.0.0.1' },
      });
    }
  }

  // ── Blood units across lifecycle states ────────────────────────────────
  const groups: BloodGroup[] = [
    BloodGroup.A_POSITIVE,
    BloodGroup.A_NEGATIVE,
    BloodGroup.B_POSITIVE,
    BloodGroup.B_NEGATIVE,
    BloodGroup.AB_POSITIVE,
    BloodGroup.AB_NEGATIVE,
    BloodGroup.O_POSITIVE,
    BloodGroup.O_NEGATIVE,
  ];
  const components: BloodComponent[] = [
    BloodComponent.WHOLE_BLOOD,
    BloodComponent.PACKED_RED_CELLS,
    BloodComponent.FRESH_FROZEN_PLASMA,
    BloodComponent.PLATELET_CONCENTRATE,
  ];

  let seq = 1;
  for (const bank of [centralBank, coimbatoreBank]) {
    for (let i = 0; i < 24; i++) {
      const group = groups[i % groups.length];
      const component = components[i % components.length];
      const expired = i % 11 === 0;
      const quarantined = i % 7 === 0;
      const pendingTest = i % 5 === 0;
      const collectionDate = new Date(Date.now() - (expired ? i + 40 : i + 1) * DAY);
      const expiryDate = expired
        ? new Date(Date.now() - DAY)
        : new Date(Date.now() + (35 - i) * DAY);

      const uniqueUnitId = `${bank.registrationNumber}-U${String(seq).padStart(5, '0')}`;
      seq += 1;

      await prisma.bloodUnit.upsert({
        where: { uniqueUnitId },
        update: {},
        create: {
          tenantId: tenant.id,
          uniqueUnitId,
          facilityId: bank.id,
          bloodGroup: group,
          component,
          collectionDate,
          expiryDate,
          testingStatus: pendingTest
            ? UnitTestingStatus.PENDING
            : quarantined
              ? UnitTestingStatus.QUARANTINED
              : UnitTestingStatus.TESTED_NON_REACTIVE,
          testedAt: pendingTest ? null : collectionDate,
          releaseStatus: quarantined || pendingTest ? UnitReleaseStatus.QUARANTINED : UnitReleaseStatus.RELEASED,
          releasedAt: quarantined || pendingTest ? null : collectionDate,
          status: expired ? UnitStatus.EXPIRED : UnitStatus.AVAILABLE,
          storageLocation: `FR-${(i % 4) + 1}`,
          createdByUserId: inventoryStaff.id,
        },
      });
    }
  }

  // ── Stock thresholds (low-stock alert demo) ───────────────────────────
  for (const [group, component, minimum] of [
    [BloodGroup.O_NEGATIVE, BloodComponent.PACKED_RED_CELLS, 5],
    [BloodGroup.A_POSITIVE, BloodComponent.WHOLE_BLOOD, 8],
  ] as const) {
    await prisma.stockThreshold.upsert({
      where: {
        facilityId_bloodGroup_component: { facilityId: centralBank.id, bloodGroup: group, component },
      },
      update: {},
      create: {
        tenantId: tenant.id,
        facilityId: centralBank.id,
        bloodGroup: group,
        component,
        minimumUnits: minimum,
      },
    });
  }

  // ── External integration registry ─────────────────────────────────────
  const eraktkosh = await prisma.integrationConnection.findFirst({
    where: { tenantId: tenant.id, type: 'ERAKTKOSH' },
  });
  if (!eraktkosh) {
    await prisma.integrationConnection.create({
      data: {
        tenantId: tenant.id,
        type: 'ERAKTKOSH',
        status: 'PENDING_AUTHORIZATION',
        config: { note: 'Awaiting written authorization from the national blood programme' },
      },
    });
  }

  // ── Emergency request demo ─────────────────────────────────────────────
  const requestNumber = 'RS-EMG-000001';
  let request = await prisma.emergencyRequest.findUnique({ where: { requestNumber } });
  if (!request) {
    request = await prisma.emergencyRequest.create({
      data: {
        tenantId: tenant.id,
        requestNumber,
        requesterUserId: hospitalAdmin.id,
        requesterType: EmergencyRequesterType.HOSPITAL_REPRESENTATIVE,
        hospitalId: hospital.id,
        patientNameEnc: 'demo:ciphertext:patient-name',
        patientAge: 42,
        patientGender: 'MALE',
        bloodGroup: BloodGroup.O_NEGATIVE,
        component: BloodComponent.PACKED_RED_CELLS,
        unitsRequired: 2,
        urgency: EmergencyUrgency.CRITICAL,
        cityId: chennai.id,
        pinCode: '600003',
        contactPhoneEnc: 'demo:ciphertext:contact-phone',
        status: 'SEARCHING',
        verifiedAt: new Date(),
        verifiedByUserId: hospitalAdmin.id,
        slaDueAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        events: {
          create: [
            { eventType: 'SUBMITTED', toStatus: 'SUBMITTED', actorUserId: hospitalAdmin.id },
            { eventType: 'VERIFIED', fromStatus: 'SUBMITTED', toStatus: 'VERIFIED', actorUserId: hospitalAdmin.id },
            { eventType: 'SEARCH_STARTED', fromStatus: 'VERIFIED', toStatus: 'SEARCHING', actorUserId: platformAdmin.id },
          ],
        },
        responses: {
          create: [
            { tenantId: tenant.id, facilityId: centralBank.id, status: 'NOTIFIED' },
            { tenantId: tenant.id, facilityId: coimbatoreBank.id, status: 'NOTIFIED' },
          ],
        },
      },
    });
  }

  // Reserve one eligible unit for the emergency request.
  const eligible = await prisma.bloodUnit.findFirst({
    where: {
      facilityId: centralBank.id,
      bloodGroup: BloodGroup.O_NEGATIVE,
      releaseStatus: UnitReleaseStatus.RELEASED,
      testingStatus: UnitTestingStatus.TESTED_NON_REACTIVE,
      status: UnitStatus.AVAILABLE,
      expiryDate: { gt: new Date() },
      reservations: { none: { status: 'ACTIVE' } },
    },
  });
  if (eligible) {
    const active = await prisma.reservation.findFirst({ where: { unitId: eligible.id, status: 'ACTIVE' } });
    if (!active) {
      await prisma.$transaction([
        prisma.reservation.create({
          data: {
            tenantId: tenant.id,
            unitId: eligible.id,
            emergencyRequestId: request.id,
            targetType: 'EMERGENCY_REQUEST',
            hospitalId: hospital.id,
            reservedByUserId: bankManager.id,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        }),
        prisma.bloodUnit.update({ where: { id: eligible.id }, data: { status: UnitStatus.RESERVED, version: { increment: 1 } } }),
        prisma.unitEvent.create({
          data: {
            unitId: eligible.id,
            eventType: 'RESERVED',
            fromStatus: 'AVAILABLE',
            toStatus: 'RESERVED',
            actorUserId: bankManager.id,
            reason: `Emergency request ${requestNumber}`,
          },
        }),
      ]);
    }
  }

  console.log('Seed complete.');
  console.log(`Plans: ${starter.code}, ${network.code}, enterprise`);
  console.log(`Tenant: ${tenant.name} (${tenant.slug})`);
  console.log(`Facilities: ${centralBank.name}, ${adyarBank.name}, ${coimbatoreBank.name}, ${hospital.name}`);
  console.log(`Emergency request: ${requestNumber}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
