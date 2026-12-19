import { buildEligibilityWhere, isUnitEligible, type UnitEligibilityInput } from './availability.rules';

describe('buildEligibilityWhere', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  it('requires verified facility, release, non-reactive test, future expiry and no active reservation', () => {
    const where = buildEligibilityWhere({}, now);

    expect(where.status).toBe('AVAILABLE');
    expect(where.releaseStatus).toBe('RELEASED');
    expect(where.testingStatus).toBe('TESTED_NON_REACTIVE');
    expect(where.expiryDate).toEqual({ gt: now });
    expect(where.reservations).toEqual({ none: { status: 'ACTIVE' } });
    expect(where.facility).toMatchObject({ verificationStatus: 'VERIFIED', isActive: true });
  });

  it('applies city and PIN code filters to the facility', () => {
    const where = buildEligibilityWhere({ cityId: 'city-1', pinCode: '600001' }, now);
    expect(where.facility).toMatchObject({ cityId: 'city-1', pinCode: '600001' });
  });

  it('resolves district and state through the city relation', () => {
    const byDistrict = buildEligibilityWhere({ districtId: 'district-1' }, now);
    expect(byDistrict.facility).toMatchObject({ city: { districtId: 'district-1' } });

    const byState = buildEligibilityWhere({ stateId: 'state-1' }, now);
    expect(byState.facility).toMatchObject({ city: { district: { stateId: 'state-1' } } });
  });

  it('filters group and component when provided', () => {
    const where = buildEligibilityWhere({ bloodGroup: 'O_NEGATIVE', component: 'PACKED_RED_CELLS' }, now);
    expect(where.bloodGroup).toBe('O_NEGATIVE');
    expect(where.component).toBe('PACKED_RED_CELLS');
  });
});

describe('isUnitEligible', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');
  const base: UnitEligibilityInput = {
    status: 'AVAILABLE',
    releaseStatus: 'RELEASED',
    testingStatus: 'TESTED_NON_REACTIVE',
    expiryDate: new Date('2026-02-01T00:00:00.000Z'),
    activeReservations: 0,
    facilityVerified: true,
    facilityActive: true,
  };

  it('accepts a fully eligible unit', () => {
    expect(isUnitEligible(base, now)).toBe(true);
  });

  it.each<[string, Partial<UnitEligibilityInput>]>([
    ['reserved', { status: 'RESERVED' }],
    ['quarantined release', { releaseStatus: 'QUARANTINED' }],
    ['reactive test', { testingStatus: 'TESTED_REACTIVE' }],
    ['expired', { expiryDate: new Date('2025-12-31T00:00:00.000Z') }],
    ['actively reserved', { activeReservations: 1 }],
    ['unverified facility', { facilityVerified: false }],
    ['inactive facility', { facilityActive: false }],
  ])('rejects a unit that is %s', (_label, override) => {
    expect(isUnitEligible({ ...base, ...override }, now)).toBe(false);
  });
});
