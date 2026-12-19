import type { Membership, Tenant, User } from '@prisma/client';
import type { Permission, Role } from '@raktasetu/shared';

export interface CentralTokenClaims {
  sub: string;
  email?: string;
  phone?: string;
  name?: string;
  tenant_id?: string;
  roles?: string[];
  scope?: string;
  exp?: number;
  iat?: number;
  iss?: string;
  aud?: string | string[];
}

export type MembershipWithTenant = Membership & { tenant: Tenant };

export interface AuthenticatedPrincipal {
  user: User;
  memberships: MembershipWithTenant[];
  roles: Role[];
  permissions: Permission[];
  activeTenantId: string | null;
  activeMembership: MembershipWithTenant | null;
  claims: CentralTokenClaims;
}
