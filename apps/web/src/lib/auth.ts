export interface TokenClaims {
  sub: string;
  name?: string;
  email?: string;
  tenant_id?: string;
  exp?: number;
}

const TOKEN_KEY = 'rs_token';

export function decodeToken(token: string): TokenClaims | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(decoded))) as TokenClaims;
  } catch {
    return null;
  }
}

export function saveSession(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  // Readable by middleware for route protection; the API validates it.
  document.cookie = `${TOKEN_KEY}=${token}; path=/; max-age=43200; samesite=lax`;
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${TOKEN_KEY}=; path=/; max-age=0; samesite=lax`;
}

export function isLoggedIn(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.localStorage.getItem(TOKEN_KEY));
}

export const DEMO_USERS = [
  { label: 'Central Super Admin', centralUserId: 'central-super-admin', email: 'superadmin@raktasetu.example', hint: 'Everything, all tenants' },
  { label: 'Blood Bank Owner', centralUserId: 'central-bank-owner', email: 'owner@chennaiblood.example', hint: 'Chennai Central Blood Bank' },
  { label: 'Inventory Staff', centralUserId: 'central-inventory-staff', email: 'inventory@chennaiblood.example', hint: 'Units, reservations, issuance' },
  { label: 'Hospital Admin', centralUserId: 'central-hospital-admin', email: 'admin@ggh.example', hint: 'Government General Hospital' },
  { label: 'City Administrator', centralUserId: 'central-city-admin', email: 'cityadmin@chennai.example', hint: 'Chennai region' },
  { label: 'Blood Donor', centralUserId: 'central-donor-1', email: 'donor1@example.com', hint: 'Consent, history, requests' },
  { label: 'Patient / Public', centralUserId: 'central-patient-1', email: 'patient1@example.com', hint: 'Emergency requests' },
];
