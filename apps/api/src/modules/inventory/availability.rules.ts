import { Prisma } from '@prisma/client';

export interface AvailabilityFilters {
  cityId?: string;
  districtId?: string;
  stateId?: string;
  pinCode?: string;
  bloodGroup?: string;
  component?: string;
}

/**
 * The single source of truth for "available" unit eligibility, mirrored by
 * the `eligible_blood_units` SQL view.
 *
 * A unit counts only when ALL hold:
 *  - facility is VERIFIED and active
 *  - unit status AVAILABLE, release RELEASED, testing NON_REACTIVE
 *  - expiry in the future
 *  - no ACTIVE reservation
 */
export function buildEligibilityWhere(
  filters: AvailabilityFilters,
  now: Date = new Date(),
): Prisma.BloodUnitWhereInput {
  const facility: Prisma.BloodBankWhereInput = {
    verificationStatus: 'VERIFIED',
    isActive: true,
  };
  if (filters.cityId) facility.cityId = filters.cityId;
  if (filters.pinCode) facility.pinCode = filters.pinCode;

  const city: Prisma.RegionCityWhereInput = {};
  if (filters.districtId) city.districtId = filters.districtId;
  if (filters.stateId) city.district = { stateId: filters.stateId };
  if (Object.keys(city).length > 0) facility.city = city;

  return {
    status: 'AVAILABLE',
    releaseStatus: 'RELEASED',
    testingStatus: 'TESTED_NON_REACTIVE',
    expiryDate: { gt: now },
    facility,
    reservations: { none: { status: 'ACTIVE' } },
    ...(filters.bloodGroup ? { bloodGroup: filters.bloodGroup as never } : {}),
    ...(filters.component ? { component: filters.component as never } : {}),
  };
}

export interface UnitEligibilityInput {
  status: string;
  releaseStatus: string;
  testingStatus: string;
  expiryDate: Date;
  activeReservations: number;
  facilityVerified: boolean;
  facilityActive: boolean;
}

/** Pure predicate used by the API detail views and unit tests. */
export function isUnitEligible(unit: UnitEligibilityInput, now: Date = new Date()): boolean {
  return (
    unit.facilityVerified &&
    unit.facilityActive &&
    unit.status === 'AVAILABLE' &&
    unit.releaseStatus === 'RELEASED' &&
    unit.testingStatus === 'TESTED_NON_REACTIVE' &&
    unit.expiryDate.getTime() > now.getTime() &&
    unit.activeReservations === 0
  );
}
