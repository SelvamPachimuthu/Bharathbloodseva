'use client';

import Link from 'next/link';
import { Siren } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface RequestRow {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  urgency: string;
  status: string;
  cityName: string | null;
  createdAt: string;
  responses: Array<{ facilityId: string; status: string; unitsConfirmed: number }>;
}

export default function BloodBankRequestsPage() {
  const { session } = useSession();
  const myFacilityIds = (session?.memberships ?? []).map((m) => m.facilityId).filter(Boolean) as string[];
  const { data, loading, error } = useApi<{ items: RequestRow[]; total: number }>(
    session ? '/emergency-requests?pageSize=100' : null,
  );

  const relevant = (data?.items ?? []).filter((request) =>
    request.responses.some((response) => myFacilityIds.includes(response.facilityId)),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Blood bank"
        title="Emergency requests"
        description="Requests where your facility has been notified. Confirm availability only for specific eligible units."
        actions={
          <Link href="/portal/blood-bank" className={buttonVariants({ variant: 'outline' })}>
            Back to inventory
          </Link>
        }
      />

      <Card>
        <CardContent className="p-0">
          <DataState
            loading={loading}
            error={error}
            isEmpty={relevant.length === 0}
            emptyTitle="No emergency requests for your facility"
            emptyDescription="When a verified request matches your city and services, your facility is notified here and by push/SMS."
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Requirement</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Request status</TableHead>
                  <TableHead>Your response</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {relevant.map((request) => {
                  const myResponse = request.responses.find((response) => myFacilityIds.includes(response.facilityId));
                  return (
                    <TableRow key={request.id}>
                      <TableCell className="font-mono text-xs text-primary">{request.requestNumber}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BloodGroupBadge group={request.bloodGroup} />
                          <div>
                            <p className="text-sm">{titleCase(request.component)}</p>
                            <p className="text-xs text-muted-foreground">{request.unitsRequired} unit(s) · {request.cityName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><UrgencyBadge urgency={request.urgency} /></TableCell>
                      <TableCell><RequestStatusBadge status={request.status} /></TableCell>
                      <TableCell className="text-xs">{myResponse ? titleCase(myResponse.status) : '—'}{myResponse?.unitsConfirmed ? ` · ${myResponse.unitsConfirmed} unit(s)` : ''}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(request.createdAt, true)}</TableCell>
                      <TableCell className="text-right">
                        <Link href={`/portal/requests/${request.id}`} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1')}>
                          <Siren className="h-3.5 w-3.5" /> Open
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DataState>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        A reservation is created only after your facility confirms specific units. The reservation is
        held for 30 minutes and appears in your inventory reservations.
      </p>
    </div>
  );
}
