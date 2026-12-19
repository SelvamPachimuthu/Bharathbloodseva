'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Plus } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface EmergencyRequestRow {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  cityName: string | null;
  createdAt: string;
  hospital: { id: string; name: string } | null;
}

export default function RequestsPage() {
  const { session, loading: sessionLoading } = useSession();
  const [status, setStatus] = useState('');
  const { data, loading, error } = useApi<{ items: EmergencyRequestRow[]; total: number }>(
    session ? '/emergency-requests?pageSize=100' : null,
  );

  const items = useMemo(
    () => (data?.items ?? []).filter((request) => !status || request.status === status),
    [data, status],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Requests"
        title="Blood requests"
        description="Requests you raised, your hospital's requests, and requests your facility was asked to serve."
        actions={
          <Link href="/emergency" className={cn(buttonVariants(), 'gap-1.5')}>
            <Plus className="h-4 w-4" /> New request
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-52">
          <option value="">All statuses</option>
          {['SUBMITTED', 'VERIFIED', 'SEARCHING', 'CONFIRMED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'UNFULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'].map((item) => (
            <option key={item} value={item}>{titleCase(item)}</option>
          ))}
        </Select>
        <span className="text-xs text-muted-foreground">{items.length} request(s)</span>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataState
            loading={loading || sessionLoading}
            error={error}
            isEmpty={items.length === 0}
            emptyTitle="No blood requests"
            emptyDescription="Requests you create or are involved in will appear here."
            emptyAction={<Link href="/emergency" className={buttonVariants({ size: 'sm' })}>Create a request</Link>}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Requirement</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <Link href={`/portal/requests/${request.id}`} className="font-mono text-xs font-medium text-primary hover:underline">
                        {request.requestNumber}
                      </Link>
                      {request.hospital && <p className="text-xs text-muted-foreground">{request.hospital.name}</p>}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <BloodGroupBadge group={request.bloodGroup} />
                        <div>
                          <p className="text-sm">{titleCase(request.component)}</p>
                          <p className="text-xs text-muted-foreground">{request.fulfilledUnits}/{request.unitsRequired} fulfilled</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><UrgencyBadge urgency={request.urgency} /></TableCell>
                    <TableCell><RequestStatusBadge status={request.status} /></TableCell>
                    <TableCell className="text-sm">{request.cityName ?? '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(request.createdAt, true)}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/portal/requests/${request.id}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                        Track
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataState>
        </CardContent>
      </Card>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ClipboardList className="h-3.5 w-3.5" />
        Request visibility is scoped: you see your own requests, your hospital&apos;s requests, your facility&apos;s
        notified requests and (for administrators) requests in your region.
      </p>
    </div>
  );
}
