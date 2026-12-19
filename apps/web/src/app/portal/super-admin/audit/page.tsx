'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Hash, ScrollText } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { toQuery } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorUserId: string | null;
  actor: { fullName: string; email: string | null } | null;
  before: unknown;
  after: unknown;
  ipAddress: string | null;
  requestId: string | null;
  prevHash: string | null;
  hash: string;
  createdAt: string;
}

const ENTITY_TYPES = [
  '',
  'HttpRequest',
  'BloodBank',
  'Hospital',
  'BloodUnit',
  'Reservation',
  'Issuance',
  'EmergencyRequest',
  'DonorConsentEvent',
  'StockThreshold',
  'Donation',
];

export default function AuditLogsPage() {
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [appliedAction, setAppliedAction] = useState('');
  const [page, setPage] = useState(1);

  const { data, loading, error } = useApi<{ items: AuditRow[]; total: number; totalPages: number }>(
    `/admin/audit-logs${toQuery({ entityType, action: appliedAction, page, pageSize: 25 })}`,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="Audit logs"
        description="Append-only, hash-chained record of security and medical-data events. Entries cannot be edited or deleted."
        actions={<Link href="/portal/super-admin" className={buttonVariants({ variant: 'outline' })}>Back to overview</Link>}
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={entityType} onChange={(event) => { setEntityType(event.target.value); setPage(1); }} className="sm:w-64">
          {ENTITY_TYPES.map((item) => <option key={item} value={item}>{item ? titleCase(item) : 'All entities'}</option>)}
        </Select>
        <Input
          value={action}
          onChange={(event) => setAction(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { setAppliedAction(action); setPage(1); } }}
          placeholder="Filter action (e.g. UNITS_RESERVED) and press Enter"
          className="flex-1"
        />
        <span className="self-center text-xs text-muted-foreground">{data?.total ?? 0} entries</span>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataState loading={loading} error={error} isEmpty={(data?.items.length ?? 0) === 0} emptyTitle="No audit entries match" loadingRows={8}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Chain</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.items ?? []).map((row) => (
                  <TableRow key={row.id} className="align-top">
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDate(row.createdAt, true)}
                      {row.requestId && <p className="font-mono text-[9px] text-muted-foreground">{row.requestId.slice(0, 8)}</p>}
                    </TableCell>
                    <TableCell className="text-xs">
                      {row.actor ? (
                        <>
                          <p className="font-medium">{row.actor.fullName}</p>
                          <p className="text-[10px] text-muted-foreground">{row.actor.email}</p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">System</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-[11px] font-medium">{row.action}</p>
                      {(row.before !== null || row.after !== null) && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-[10px] text-primary">Payload</summary>
                          <pre className="mt-1 max-h-40 max-w-72 overflow-auto rounded bg-muted p-2 text-[9px] leading-relaxed">
                            {JSON.stringify({ before: row.before, after: row.after }, null, 2)}
                          </pre>
                        </details>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{titleCase(row.entityType)}</p>
                      <p className="font-mono text-[9px] text-muted-foreground">{row.entityId?.slice(0, 12) ?? '—'}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-[9px] text-muted-foreground" title={`hash ${row.hash}\nprev ${row.prevHash ?? 'genesis'}`}>
                        <Hash className="h-3 w-3" />
                        <span className="font-mono">{row.hash.slice(0, 10)}…</span>
                      </div>
                      <p className={cn('mt-0.5 text-[9px]', row.prevHash ? 'text-teal-600' : 'text-muted-foreground')}>
                        {row.prevHash ? 'chained' : 'genesis'}
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataState>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ScrollTrigger /> Page {page} of {data?.totalPages ?? 1}
        </p>
        <div className="flex gap-2">
          <button className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))} disabled={page >= (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}

function ScrollTrigger() {
  return <ScrollText className="h-3.5 w-3.5" />;
}
