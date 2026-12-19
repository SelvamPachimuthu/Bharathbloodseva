import type { BloodComponent, BloodGroup } from './blood';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
  requestId?: string;
}

export interface AvailabilityQuery {
  cityId?: string;
  districtId?: string;
  stateId?: string;
  pinCode?: string;
  bloodGroup?: BloodGroup;
  component?: BloodComponent;
}

export interface AvailabilityBucket {
  cityId: string;
  cityName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  availableUnits: number;
  facilityCount: number;
  nearestExpiry: string | null;
  dataFreshnessAt: string | null;
}

export interface PublicBloodBankSummary {
  id: string;
  name: string;
  cityName: string;
  pinCode: string;
  phone: string;
  emergencyPhone: string | null;
  services: BloodComponent[];
  verificationStatus: 'VERIFIED';
  dataFreshnessAt: string | null;
}

export interface EmergencyRequestSummary {
  id: string;
  requestNumber: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  cityName: string;
  createdAt: string;
}

export interface NotificationSummary {
  id: string;
  title: string;
  body: string;
  channel: 'IN_APP' | 'PUSH' | 'SMS' | 'EMAIL';
  readAt: string | null;
  createdAt: string;
}

export interface SessionMembership {
  tenantId: string;
  tenantSlug: string;
  role: string;
  scope: 'TENANT' | 'BLOOD_BANK' | 'HOSPITAL' | 'REGION';
  facilityId: string | null;
  regionCityId: string | null;
}

export interface SessionUser {
  id: string;
  centralUserId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  memberships: SessionMembership[];
  permissions: string[];
}
