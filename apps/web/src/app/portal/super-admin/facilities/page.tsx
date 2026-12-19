'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, HeartPulse, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { toQuery } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface FacilityRow {
  id: string;
  name: string;
  registrationNumber: string;
  verificationStatus: string;
  phone: string;
  pinCode: string;
  city: { name: string; district: { state: { name: string } } };
  dataFreshnessAt?: string | null;
  freshnessStatus?: string;
  type?: string;
  hasBloodStorage?: boolean;
  createdAt: string;
}

export default function AdminFacilitiesPage() {
  const [kind, setKind] = useState<'blood-bank' | 'hospital'>('blood-bank');
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [appliedTerm, setAppliedTerm] = useState('');

  const { data, loading, error } = useApi<{ items: FacilityRow[]; total: number }>(
    `/${kind === 'blood-bank' ? 'blood-banks' : 'hospitals'}${toQuery({
      verificationStatus: status,
      q: appliedTerm,
      pageSize: 100,
    })}`,
  );

  const counts = new Map<string, number>();
  for (const facility of data?.items ?? []) {
    counts.set(facility.verificationStatus, (counts.get(facility.verificationStatus) ?? 0) + 1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="All facilities"
        description="Every blood bank and hospital registered on RaktaSetu, across all tenants."
        actions={
          <>
            <Link href="/portal/super-admin/verifications" className={buttonVariants({ variant: 'outline' })}>Verification queue</Link>
            <Link href="/portal/super-admin" className={buttonVariants()}>Back to overview</Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border bg-card p-1">
          <button
            onClick={() => { setKind('blood-bank'); setStatus(''); }}
            className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium', kind === 'blood-bank' && 'bg-crimson-50 text-primary')}
          >
            <Building2 className="h-3.5 w-3.5" /> Blood banks
          </button>
          <button
            onClick={() => { setKind('hospital'); setStatus(''); }}
            className={cn('flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium', kind === 'hospital' && 'bg-crimson-50 text-primary')}
          >
            <HeartPulse className="h-3.5 w-3.5" /> Hospitals
          </button>
        </div>
        <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-48">
          <option value="">All verification states</option>
          {['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED'].map((item) => (
            <option key={item} value={item}>{titleCase(item)}</option>
          ))}
        </Select>
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && setAppliedTerm(term)}
            placeholder="Search by name"
            className="border-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <Badge variant="muted">{data?.total ?? 0} facilities</Badge>
      </div>

      {counts.size > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {Array.from(counts.entries()).map(([key, count]) => (
            <Badge key={key} variant="outline">{titleCase(key)}: {count}</Badge>
          ))}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <DataState loading={loading} error={error} isEmpty={(data?.items.length ?? 0) === 0} emptyTitle="No facilities match" loadingRows={8}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Facility</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Freshness</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Registered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.items ?? []).map((facility) => (
                  <TableRow key={facility.id}>
                    <TableCell>
                      {kind === 'blood-bank' ? (
                        <Link href={`/blood-banks/${facility.id}`} className="font-medium text-primary hover:underline">{facility.name}</Link>
                      ) : (
                        <span className="font-medium">{facility.name}</span>
                      )}
                      <p className="text-[10px] text-muted-foreground">{facility.registrationNumber}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {facility.city.name}
                      <p className="text-[10px] text-muted-foreground">{facility.city.district.state.name} · {facility.pinCode}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      {kind === 'blood-bank' ? 'Blood bank' : `${titleCase(facility.type)}${facility.hasBloodStorage ? ' · storage' : ''}`}
                    </TableCell>
                    <TableCell>
                      <Badge variant={facility.verificationStatus === 'VERIFIED' ? 'success' : facility.verificationStatus === 'REJECTED' ? 'destructive' : 'warning'}>
                        {titleCase(facility.verificationStatus)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {kind === 'blood-bank' ? (
                        <FreshnessBadge status={facility.freshnessStatus ?? 'UNKNOWN'} updatedAt={facility.dataFreshnessAt} />
                      ) : (
                        <span className="text-xs text-muted-foreground">n/a</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{facility.phone}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(facility.createdAt)}</TableCell>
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
