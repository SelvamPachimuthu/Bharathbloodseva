'use client';

import Link from 'next/link';
import { Activity, Building2, Clock, Droplets, HeartPulse, MapPin, Siren, Users } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { StatCard } from '@/components/domain/stat-card';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { regionMembership, useSession } from '@/hooks/use-session';
import { formatDate, titleCase } from '@/lib/format';

interface RegionOverview {
  cityIds: string[];
  facilities: {
    total: number;
    verified: number;
    pending: number;
    staleCount: number;
    freshness: Array<{ facilityId: string; status: string; ageHours: number | null }>;
  };
  hospitals: number;
  donors: number;
  unitsByStatus: Record<string, number>;
  emergencyRequestsByStatus: Record<string, number>;
  availabilitySummary: Array<{
    cityId: string;
    availability: Array<{ bloodGroup: string; component: string; availableUnits: number; facilityCount: number }>;
  }>;
  generatedAt: string;
}

interface FreshnessRow {
  facilityId: string;
  name: string;
  cityName: string;
  dataFreshnessAt: string | null;
  status: string;
}

interface EmergencyMonitor {
  items: Array<{
    id: string;
    requestNumber: string;
    bloodGroup: string;
    component: string;
    urgency: string;
    status: string;
    cityName: string | null;
    unitsRequired: number;
    createdAt: string;
  }>;
  stats: Array<{ status: string; urgency: string; count: number }>;
}

export default function CityAdminPage() {
  const { session } = useSession();
  const region = regionMembership(session?.memberships);
  const cityId = region?.regionCityId ?? undefined;
  const suffix = cityId ? `?cityId=${cityId}` : '';

  const overview = useApi<RegionOverview>(session ? `/admin/region-overview${suffix}` : null);
  const freshness = useApi<FreshnessRow[]>(session ? `/admin/inventory-freshness${suffix}` : null);
  const emergency = useApi<EmergencyMonitor>(session ? `/admin/emergency-monitor${suffix}` : null);

  const openRequests =
    (overview.data?.emergencyRequestsByStatus.SEARCHING ?? 0) +
    (overview.data?.emergencyRequestsByStatus.CONFIRMED ?? 0) +
    (overview.data?.emergencyRequestsByStatus.SUBMITTED ?? 0) +
    (overview.data?.emergencyRequestsByStatus.VERIFIED ?? 0);

  const groupTotals = new Map<string, number>();
  for (const summary of overview.data?.availabilitySummary ?? []) {
    for (const bucket of summary.availability) {
      groupTotals.set(bucket.bloodGroup, (groupTotals.get(bucket.bloodGroup) ?? 0) + bucket.availableUnits);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={region ? `${region.role.replaceAll('_', ' ')}` : 'Administration'}
        title="Regional dashboard"
        description="Verified facilities, city-wise availability, data freshness and emergency oversight for your region."
        actions={
          <>
            <Link href="/portal/super-admin" className={buttonVariants({ variant: 'outline' })}>Platform view</Link>
            <Link href="/blood-banks" className={buttonVariants()}>Facility directory</Link>
          </>
        }
      />

      {!region && (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Your account has city-administration permissions but no region membership. Ask a platform
            administrator to assign your city or district.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified blood banks" value={overview.data?.facilities.verified ?? '—'} hint={`${overview.data?.facilities.total ?? 0} total in region`} icon={<Building2 className="h-5 w-5" />} tone="accent" />
        <StatCard label="Pending verification" value={overview.data?.facilities.pending ?? '—'} hint="Facilities awaiting review" icon={<Clock className="h-5 w-5" />} tone="warning" />
        <StatCard label="Hospitals" value={overview.data?.hospitals ?? '—'} hint="Verified in region" icon={<HeartPulse className="h-5 w-5" />} />
        <StatCard label="Registered donors" value={overview.data?.donors ?? '—'} hint="Donor profiles in region" icon={<Users className="h-5 w-5" />} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Droplets className="h-4 w-4 text-primary" /> City-wise availability</CardTitle>
          </CardHeader>
          <CardContent>
            {groupTotals.size === 0 ? (
              <p className="text-sm text-muted-foreground">No eligible units reported in the region.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Array.from(groupTotals.entries()).map(([group, units]) => (
                  <div key={group} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">{group.replaceAll('_', ' ')}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-teal-600">{units}</p>
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">units</p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {Object.entries(overview.data?.unitsByStatus ?? {}).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
                  <span className="text-muted-foreground">{titleCase(status)}</span>
                  <span className="font-medium tabular-nums">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Siren className="h-4 w-4 text-primary" /> Emergency requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg bg-crimson-50 p-4">
              <p className="text-xs uppercase tracking-wide text-crimson-700">Open requests</p>
              <p className="mt-1 text-3xl font-semibold text-crimson-700">{openRequests}</p>
              <p className="text-xs text-ink-500">Submitted, verified, searching or confirmed</p>
            </div>
            <div className="mt-3 space-y-1.5 text-sm">
              {Object.entries(overview.data?.emergencyRequestsByStatus ?? {}).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between border-b py-1.5 last:border-0">
                  <span className="text-muted-foreground">{titleCase(status)}</span>
                  <span className="font-medium tabular-nums">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-primary" /> Inventory freshness</CardTitle>
            <span className="text-xs text-muted-foreground">{overview.data?.facilities.staleCount ?? 0} stale</span>
          </CardHeader>
          <CardContent className="p-0">
            <DataState loading={freshness.loading} error={freshness.error} isEmpty={(freshness.data?.length ?? 0) === 0} emptyTitle="No verified facilities" loadingRows={4}>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Facility</TableHead><TableHead>City</TableHead><TableHead>Freshness</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {(freshness.data ?? []).slice(0, 12).map((row) => (
                    <TableRow key={row.facilityId}>
                      <TableCell className="text-sm">{row.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{row.cityName}</TableCell>
                      <TableCell><FreshnessBadge status={row.status} updatedAt={row.dataFreshnessAt} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4 text-primary" /> Emergency monitor</CardTitle>
            <Link href="/portal/super-admin/emergency" className="text-xs font-medium text-primary hover:underline">Detail</Link>
          </CardHeader>
          <CardContent className="p-0">
            <DataState loading={emergency.loading} error={emergency.error} isEmpty={(emergency.data?.items.length ?? 0) === 0} emptyTitle="No requests in region" loadingRows={4}>
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Request</TableHead><TableHead>Urgency</TableHead><TableHead>Status</TableHead><TableHead /></TableRow>
                </TableHeader>
                <TableBody>
                  {(emergency.data?.items ?? []).slice(0, 12).map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <p className="font-mono text-[11px]">{request.requestNumber}</p>
                        <p className="text-[10px] text-muted-foreground">{request.cityName} · {formatDate(request.createdAt)}</p>
                      </TableCell>
                      <TableCell><UrgencyBadge urgency={request.urgency} /></TableCell>
                      <TableCell><RequestStatusBadge status={request.status} /></TableCell>
                      <TableCell className="text-right">
                        <Link href={`/portal/requests/${request.id}`} className="text-xs font-medium text-primary hover:underline">Open</Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">Generated {overview.data ? formatDate(overview.data.generatedAt, true) : '—'} · Region administrators have read access to verified facilities and emergency oversight; they cannot modify inventory.</p>
    </div>
  );
}
