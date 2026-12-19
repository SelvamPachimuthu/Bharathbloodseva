'use client';

import Link from 'next/link';
import { Building2, ClipboardList, HeartPulse, Package, Plus, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { StatCard } from '@/components/domain/stat-card';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { primaryFacility, useSession } from '@/hooks/use-session';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface HospitalDetail {
  id: string;
  name: string;
  registrationNumber: string;
  type: string;
  cityId: string;
  phone: string;
  email: string;
  verificationStatus: string;
  hasBloodStorage: boolean;
  city: { name: string; district: { state: { name: string } } };
}

interface RequestRow {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  hospital: { id: string; name: string } | null;
  isRequester: boolean;
  createdAt: string;
}

interface StockUnit {
  id: string;
  status: string;
  receivedAt: string;
  unit: { uniqueUnitId: string; bloodGroup: string; component: string; expiryDate: string };
  issuance: { issuedAt: string; externalCrossMatchRef: string | null };
}

export default function HospitalPortalPage() {
  const { session } = useSession();
  const facility = primaryFacility(session?.memberships, 'hospital');
  const hospitalId = facility?.facilityId ?? null;

  const hospital = useApi<HospitalDetail>(hospitalId ? `/hospitals/${hospitalId}` : null);
  const requests = useApi<{ items: RequestRow[]; total: number }>(session ? '/emergency-requests?pageSize=100' : null);
  const stock = useApi<StockUnit[]>(hospitalId ? `/inventory/hospitals/${hospitalId}/stock` : null);

  const myRequests = (requests.data?.items ?? []).filter(
    (request) => request.hospital?.id === hospitalId || request.isRequester,
  );
  const openRequests = myRequests.filter((request) =>
    ['SUBMITTED', 'VERIFIED', 'SEARCHING', 'CONFIRMED', 'PARTIALLY_FULFILLED'].includes(request.status),
  );
  const expiringStock = (stock.data ?? []).filter(
    (item) =>
      item.status === 'AVAILABLE' &&
      new Date(item.unit.expiryDate).getTime() < Date.now() + 7 * 86400_000,
  );

  if (!hospitalId) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Hospital" title="Hospital portal" />
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <Building2 className="h-6 w-6 text-primary" />
            <p className="font-medium">No hospital membership on this account</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Hospital administrators can raise blood requirements, track reservations and manage
              hospital stock. Ask your hospital administrator for access.
            </p>
            <Link href="/hospitals" className="text-sm font-medium text-primary hover:underline">Browse hospitals →</Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={hospital.data ? titleCase(hospital.data.verificationStatus) + ' hospital' : 'Hospital'}
        title={hospital.data?.name ?? 'Hospital dashboard'}
        description={hospital.data ? `${hospital.data.registrationNumber} · ${hospital.data.city.name}, ${hospital.data.city.district.state.name}` : undefined}
        actions={
          <>
            <Link href="/emergency" className={buttonVariants({ variant: 'outline' })}>
              <Plus className="h-4 w-4" /> Raise requirement
            </Link>
            <Link href="/availability" className={buttonVariants()}>Find blood</Link>
          </>
        }
      />

      {hospital.data && hospital.data.verificationStatus !== 'VERIFIED' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-50 p-4 text-sm text-amber-600">
          Hospital verification is <strong>{titleCase(hospital.data.verificationStatus)}</strong>. Some
          public and cross-organization features are limited until verification completes.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open requests" value={openRequests.length} hint="Awaiting or in progress" icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Total requests" value={myRequests.length} hint="All time (visible)" icon={<HeartPulse className="h-5 w-5" />} />
        <StatCard label="Hospital stock" value={stock.data?.length ?? '—'} hint="Units received" icon={<Package className="h-5 w-5" />} tone="accent" />
        <StatCard label="Expiring ≤ 7 days" value={expiringStock.length} hint="In hospital storage" icon={<ShieldCheck className="h-5 w-5" />} tone="warning" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Blood requirements</CardTitle>
            <Link href="/portal/requests" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="p-0">
            <DataState
              loading={requests.loading}
              error={requests.error}
              isEmpty={myRequests.length === 0}
              emptyTitle="No requirements raised"
              emptyDescription="Raise an emergency or planned blood requirement to notify verified blood banks."
              loadingRows={3}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Request</TableHead>
                    <TableHead>Need</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.slice(0, 10).map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        <p className="font-mono text-[11px]">{request.requestNumber}</p>
                        <div className="mt-0.5 flex gap-1"><UrgencyBadge urgency={request.urgency} /></div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BloodGroupBadge group={request.bloodGroup} />
                          <div>
                            <p className="text-xs">{titleCase(request.component)}</p>
                            <p className="text-[10px] text-muted-foreground">{request.fulfilledUnits}/{request.unitsRequired}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><RequestStatusBadge status={request.status} /></TableCell>
                      <TableCell className="text-right">
                        <Link href={`/portal/requests/${request.id}`} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>Track</Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Hospital blood stock</CardTitle>
            <Badge variant="muted">{stock.data?.length ?? 0} units</Badge>
          </CardHeader>
          <CardContent className="p-0">
            <DataState
              loading={stock.loading}
              error={stock.error}
              isEmpty={(stock.data?.length ?? 0) === 0}
              emptyTitle="No units in hospital storage"
              emptyDescription="Units issued by a blood bank to this hospital appear here."
              loadingRows={3}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Unit</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(stock.data ?? []).slice(0, 12).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BloodGroupBadge group={item.unit.bloodGroup} />
                          <div>
                            <p className="font-mono text-[10px]">{item.unit.uniqueUnitId}</p>
                            <p className="text-[10px] text-muted-foreground">{titleCase(item.unit.component)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{formatDate(item.unit.expiryDate)}</TableCell>
                      <TableCell><Badge variant={item.status === 'AVAILABLE' ? 'success' : 'muted'}>{titleCase(item.status)}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border bg-sand-100 p-4 text-xs text-muted-foreground">
        Hospital stock is recorded from issued blood bank units. Cross-matching references are stored with
        each issuance; RaktaSetu never substitutes for the hospital blood bank&apos;s compatibility process.
      </div>
    </div>
  );
}
