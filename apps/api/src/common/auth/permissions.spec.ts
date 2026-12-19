import { hasPermission, PERMISSIONS, permissionsForRoles } from '@raktasetu/shared';

describe('permission model', () => {
  it('grants the super admin every defined permission', () => {
    for (const permission of PERMISSIONS) {
      expect(hasPermission(['SUPER_ADMIN'], permission)).toBe(true);
    }
  });

  it('does not let inventory staff verify facilities', () => {
    expect(hasPermission(['INVENTORY_STAFF'], 'facility:verify')).toBe(false);
    expect(hasPermission(['INVENTORY_STAFF'], 'inventory:write')).toBe(true);
    expect(hasPermission(['INVENTORY_STAFF'], 'issuance:write')).toBe(true);
  });

  it('lets donors register, request blood and read their own history but not inventory', () => {
    expect(hasPermission(['DONOR'], 'donor:register')).toBe(true);
    expect(hasPermission(['DONOR'], 'emergency:create')).toBe(true);
    expect(hasPermission(['DONOR'], 'donor:export')).toBe(true);
    expect(hasPermission(['DONOR'], 'inventory:read')).toBe(false);
    expect(hasPermission(['DONOR'], 'facility:verify')).toBe(false);
  });

  it('scopes city administrators to regional analytics and verification', () => {
    expect(hasPermission(['CITY_ADMIN'], 'analytics:read:region')).toBe(true);
    expect(hasPermission(['CITY_ADMIN'], 'emergency:verify')).toBe(true);
    expect(hasPermission(['CITY_ADMIN'], 'inventory:write')).toBe(false);
  });

  it('unions multiple roles without duplicates', () => {
    const permissions = permissionsForRoles(['DONOR', 'INVENTORY_STAFF']);
    expect(new Set(permissions).size).toBe(permissions.length);
    expect(permissions).toContain('donor:export');
    expect(permissions).toContain('inventory:write');
  });
});
