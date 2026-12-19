/**
 * Blood domain constants and display labels.
 *
 * IMPORTANT: RaktaSetu does NOT implement blood compatibility or transfusion
 * matching. Nothing in this file may be used to decide whether a unit is safe
 * for a patient. Cross-matching is performed by licensed medical staff.
 */

export const BLOOD_GROUPS = [
  'A_POSITIVE',
  'A_NEGATIVE',
  'B_POSITIVE',
  'B_NEGATIVE',
  'AB_POSITIVE',
  'AB_NEGATIVE',
  'O_POSITIVE',
  'O_NEGATIVE',
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_GROUP_LABELS: Record<BloodGroup, string> = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A−',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B−',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB−',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O−',
};

export const BLOOD_COMPONENTS = [
  'WHOLE_BLOOD',
  'PACKED_RED_CELLS',
  'PLATELET_CONCENTRATE',
  'PLATELET_APHERESIS',
  'FRESH_FROZEN_PLASMA',
  'PLASMA_APHERESIS',
  'CRYOPRECIPITATE',
  'WHITE_BLOOD_CELLS',
] as const;

export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const BLOOD_COMPONENT_LABELS: Record<BloodComponent, string> = {
  WHOLE_BLOOD: 'Whole Blood',
  PACKED_RED_CELLS: 'Packed Red Cells',
  PLATELET_CONCENTRATE: 'Platelet Concentrate',
  PLATELET_APHERESIS: 'Platelet (Apheresis)',
  FRESH_FROZEN_PLASMA: 'Fresh Frozen Plasma',
  PLASMA_APHERESIS: 'Plasma (Apheresis)',
  CRYOPRECIPITATE: 'Cryoprecipitate',
  WHITE_BLOOD_CELLS: 'White Blood Cells',
};

/** Standard shelf life in days, used only as a UI default when registering. */
export const COMPONENT_SHELF_LIFE_DAYS: Record<BloodComponent, number> = {
  WHOLE_BLOOD: 35,
  PACKED_RED_CELLS: 42,
  PLATELET_CONCENTRATE: 5,
  PLATELET_APHERESIS: 5,
  FRESH_FROZEN_PLASMA: 365,
  PLASMA_APHERESIS: 365,
  CRYOPRECIPITATE: 365,
  WHITE_BLOOD_CELLS: 24,
};

export const UNIT_STATUSES = ['AVAILABLE', 'RESERVED', 'ISSUED', 'EXPIRED', 'DISCARDED'] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const TESTING_STATUSES = [
  'PENDING',
  'TESTED_NON_REACTIVE',
  'TESTED_REACTIVE',
  'INCONCLUSIVE',
  'QUARANTINED',
] as const;
export type TestingStatus = (typeof TESTING_STATUSES)[number];

export const RELEASE_STATUSES = ['QUARANTINED', 'RELEASED', 'DISCARDED'] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const EMERGENCY_STATUSES = [
  'SUBMITTED',
  'VERIFIED',
  'SEARCHING',
  'CONFIRMED',
  'PARTIALLY_FULFILLED',
  'FULFILLED',
  'UNFULFILLED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
] as const;
export type EmergencyStatus = (typeof EMERGENCY_STATUSES)[number];

export const EMERGENCY_STATUS_LABELS: Record<EmergencyStatus, string> = {
  SUBMITTED: 'Submitted',
  VERIFIED: 'Verified',
  SEARCHING: 'Searching facilities',
  CONFIRMED: 'Confirmed',
  PARTIALLY_FULFILLED: 'Partially fulfilled',
  FULFILLED: 'Fulfilled',
  UNFULFILLED: 'Unfulfilled',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const URGENCY_LEVELS = ['CRITICAL', 'URGENT', 'ROUTINE'] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

export const URGENCY_LABELS: Record<Urgency, string> = {
  CRITICAL: 'Critical',
  URGENT: 'Urgent',
  ROUTINE: 'Routine',
};

/** Human-readable business rule, shown in UI and enforced by the engine. */
export const AVAILABILITY_RULE_DESCRIPTION =
  'A unit is available only when it is verified-facility inventory, released, non-reactive tested, unexpired, not reserved and not issued.';
