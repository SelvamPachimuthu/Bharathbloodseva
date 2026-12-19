'use client';

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/use-api';
import { isLoggedIn } from '@/lib/auth';

export interface SessionMembership {
  tenantId: string;
  tenantSlug: string;
  role: string;
  scope: 'TENANT' | 'BLOOD_BANK' | 'HOSPITAL' | 'REGION';
  facilityId: string | null;
  regionCityId: string | null;
  regionDistrictId?: string | null;
}

export interface Session {
  id: string;
  centralUserId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: string[];
  permissions: string[];
  activeTenantId: string | null;
  memberships: SessionMembership[];
}

export function useSession() {
  // Resolve the token after hydration so server and client first render match.
  const [loggedIn, setLoggedIn] = useState(false);
  const [resolved, setResolved] = useState(false);
  useEffect(() => {
    setLoggedIn(isLoggedIn());
    setResolved(true);
  }, []);
  const { data, loading: apiLoading, error, reload } = useApi<Session>(loggedIn ? '/auth/me' : null);
  return { session: data, loading: !resolved || apiLoading, error, reload, loggedIn };
}

export function primaryFacility(memberships: SessionMembership[] | undefined, kind: 'blood-bank' | 'hospital') {
  if (!memberships) return null;
  const roles =
    kind === 'blood-bank'
      ? ['BLOOD_BANK_OWNER', 'BLOOD_BANK_MANAGER', 'INVENTORY_STAFF']
      : ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'];
  return memberships.find((m) => m.facilityId && roles.includes(m.role)) ?? null;
}

export function regionMembership(memberships: SessionMembership[] | undefined) {
  return memberships?.find((m) => m.regionCityId || m.regionDistrictId) ?? null;
}
