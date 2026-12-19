/**
 * Role and permission model shared by the API guards, the web UI and tests.
 * Keep in sync with docs/permission-matrix.md.
 */

export const ROLES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'BLOOD_BANK_OWNER',
  'BLOOD_BANK_MANAGER',
  'INVENTORY_STAFF',
  'HOSPITAL_ADMIN',
  'HOSPITAL_STAFF',
  'CITY_ADMIN',
  'DISTRICT_ADMIN',
  'DONOR',
  'PATIENT',
] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'tenant:manage',
  'subscription:manage',
  'facility:verify',
  'facility:manage',
  'inventory:read',
  'inventory:write',
  'inventory:release',
  'reservation:cancel',
  'issuance:write',
  'emergency:create',
  'emergency:verify',
  'emergency:confirm',
  'emergency:track:any',
  'emergency:track:region',
  'donor:register',
  'donor:read:contact',
  'donor:export',
  'analytics:read:facility',
  'analytics:read:region',
  'audit:read',
  'report:export',
  'integration:manage',
  'region:manage',
  'user:manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const PUBLIC_PERMISSIONS: Permission[] = [
  'emergency:create',
  'donor:register',
];

const DONOR_PERMISSIONS: Permission[] = [
  ...PUBLIC_PERMISSIONS,
  'donor:export',
];

const PATIENT_PERMISSIONS: Permission[] = [...PUBLIC_PERMISSIONS];

const HOSPITAL_STAFF_PERMISSIONS: Permission[] = [
  'emergency:create',
  'emergency:verify',
  'emergency:track:any',
  'inventory:read',
  'donor:register',
  'analytics:read:facility',
];

const HOSPITAL_ADMIN_PERMISSIONS: Permission[] = [
  ...HOSPITAL_STAFF_PERMISSIONS,
  'emergency:verify',
  'facility:manage',
  'report:export',
  'inventory:read',
];

const INVENTORY_STAFF_PERMISSIONS: Permission[] = [
  'inventory:read',
  'inventory:write',
  'inventory:release',
  'reservation:cancel',
  'issuance:write',
  'emergency:confirm',
  'emergency:create',
  'emergency:track:any',
  'donor:register',
];

const BLOOD_BANK_MANAGER_PERMISSIONS: Permission[] = [
  ...INVENTORY_STAFF_PERMISSIONS,
  'facility:manage',
  'analytics:read:facility',
  'report:export',
  'audit:read',
  'donor:read:contact',
  'user:manage',
];

const BLOOD_BANK_OWNER_PERMISSIONS: Permission[] = [
  ...BLOOD_BANK_MANAGER_PERMISSIONS,
  'subscription:manage',
];

const CITY_ADMIN_PERMISSIONS: Permission[] = [
  'emergency:create',
  'emergency:track:region',
  'emergency:verify',
  'analytics:read:region',
  'audit:read',
  'region:manage',
  'report:export',
  'inventory:read',
  'facility:manage',
];

const DISTRICT_ADMIN_PERMISSIONS: Permission[] = [...CITY_ADMIN_PERMISSIONS, 'facility:verify'];

const PLATFORM_ADMIN_PERMISSIONS: Permission[] = [...PERMISSIONS];

const SUPER_ADMIN_PERMISSIONS: Permission[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: SUPER_ADMIN_PERMISSIONS,
  PLATFORM_ADMIN: PLATFORM_ADMIN_PERMISSIONS,
  BLOOD_BANK_OWNER: BLOOD_BANK_OWNER_PERMISSIONS,
  BLOOD_BANK_MANAGER: BLOOD_BANK_MANAGER_PERMISSIONS,
  INVENTORY_STAFF: INVENTORY_STAFF_PERMISSIONS,
  HOSPITAL_ADMIN: HOSPITAL_ADMIN_PERMISSIONS,
  HOSPITAL_STAFF: HOSPITAL_STAFF_PERMISSIONS,
  CITY_ADMIN: CITY_ADMIN_PERMISSIONS,
  DISTRICT_ADMIN: DISTRICT_ADMIN_PERMISSIONS,
  DONOR: DONOR_PERMISSIONS,
  PATIENT: PATIENT_PERMISSIONS,
};

export function hasPermission(roles: Role[], permission: Permission): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

export function permissionsForRoles(roles: Role[]): Permission[] {
  return Array.from(new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? [])));
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Central Super Admin',
  PLATFORM_ADMIN: 'Blood Bank Platform Admin',
  BLOOD_BANK_OWNER: 'Blood Bank Owner',
  BLOOD_BANK_MANAGER: 'Blood Bank Manager',
  INVENTORY_STAFF: 'Authorized Inventory Staff',
  HOSPITAL_ADMIN: 'Hospital Administrator',
  HOSPITAL_STAFF: 'Hospital Staff',
  CITY_ADMIN: 'City Administrator',
  DISTRICT_ADMIN: 'District Administrator',
  DONOR: 'Registered Blood Donor',
  PATIENT: 'Patient or Public User',
};
