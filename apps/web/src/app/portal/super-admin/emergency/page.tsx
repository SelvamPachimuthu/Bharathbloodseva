'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Siren } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { toQuery } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';

interface MonitorItem {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  cityName: string | null;
  hospital: { name: string } | null;
  createdAt: string;
}

interface Monitor {
  items: MonitorItem[];
  stats: Array<{ status: string; urgency: string; count: number }>;
}

export default function EmergencyMonitorPage() {
  const [status, setStatus] = useState('');
  const [urgency, setUrgency] = useState('');
  const { data, loading, error } = useApi<Monitor>(
    `/admin/emergency-monitor${toQuery({ status, urgency })}`,
  );

  const statsByStatus = new Map<string, number>();
  for (const stat of data?.stats ?? []) {
    statsByStatus.set(stat.status, (statsByStatus.get(stat.status) ?? 0) + stat.count);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="Emergency request monitoring"
        description="Open and historical emergency requests across the platform, with urgency and SLA visibility."
        actions={<Link href="/portal/super-admin" className={buttonVariants({ variant: 'outline' })}>Back to overview</Link>}
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {Array.from(statsByStatus.entries()).map(([key, count]) => (
          <div key={key} className="rounded-xl border bg-card p-3">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{titleCase(key)}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{count}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-52">
          <option value="">All statuses</option>
          {['SUBMITTED', 'VERIFIED', 'SEARCHING', 'CONFIRMED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'UNFULFILLED', 'CANCELLED', 'EXPIRED', 'REJECTED'].map((item) => (
            <option key={item} value={item}>{titleCase(item)}</option>
          ))}
        </Select>
        <Select value={urgency} onChange={(event) => setUrgency(event.target.value)} className="w-44">
          <option value="">All urgency</option>
          {['CRITICAL', 'URGENT', 'ROUTINE'].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
        </Select>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Siren className="h-4 w-4 text-primary" /> Requests</CardTitle></CardHeader>
        <CardContent className="p-0">
          <DataState loading={loading} error={error} isEmpty={(data?.items.length ?? 0) === 0} emptyTitle="No requests match" loadingRows={6}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Need</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Fulfilment</TableHead>
                  <TableHead>Raised</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.items ?? []).map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <p className="font-mono text-[11px] text-primary">{request.requestNumber}</p>
                      <p className="text-[10px] text-muted-foreground">{request.hospital?.name ?? 'Direct request'} · {request.cityName}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <BloodGroupBadge group={request.bloodGroup} />
                        <span className="text-xs">{titleCase(request.component)}</span>
                      </div>
                    </TableCell>
                    <TableCell><UrgencyBadge urgency={request.urgency} /></TableCell>
                    <TableCell><RequestStatusBadge status={request.status} /></TableCell>
                    <TableCell>
                      <Badge variant="muted">{request.fulfilledUnits}/{request.unitsRequired}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(request.createdAt, true)}</TableCell>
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
  );
}
