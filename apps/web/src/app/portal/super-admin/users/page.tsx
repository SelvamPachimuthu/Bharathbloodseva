'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, Users } from 'lucide-react';
import { ROLES } from '@raktasetu/shared';
import { Badge } from '@/components/ui/badge';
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

interface UserRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  memberships: Array<{ role: string; facilityId: string | null; regionCityId: string | null; regionDistrictId: string | null; tenantId: string }>;
  donorProfile: { bloodGroup: string; totalDonations: number; cityId: string | null } | null;
}

export default function UsersPage() {
  const [term, setTerm] = useState('');
  const [appliedTerm, setAppliedTerm] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);

  const { data, loading, error } = useApi<{ items: UserRow[]; total: number; totalPages: number }>(
    `/admin/users${toQuery({ q: appliedTerm, role, page, pageSize: 25 })}`,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="Registered users"
        description="Users across tenants, scoped by your role: platform administrators see all, facility managers see their facility users."
        actions={<Link href="/portal/super-admin" className={buttonVariants({ variant: 'outline' })}>Back to overview</Link>}
      />

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex flex-1 items-center gap-2 rounded-lg border bg-card px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { setAppliedTerm(term); setPage(1); } }}
            placeholder="Search name, email or phone"
            className="border-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <Select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }} className="sm:w-64">
          <option value="">All roles</option>
          {ROLES.map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}
        </Select>
        <Badge variant="muted" className="self-center">{data?.total ?? 0} users</Badge>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataState loading={loading} error={error} isEmpty={(data?.items.length ?? 0) === 0} emptyTitle="No users match" loadingRows={6}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last login</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.items ?? []).map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <p className="font-medium">{user.fullName}</p>
                      <p className="text-[10px] text-muted-foreground">Joined {formatDate(user.createdAt)}</p>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p>{user.email ?? '—'}</p>
                      <p className="text-muted-foreground">{user.phone ?? '—'}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-56 flex-wrap gap-1">
                        {user.memberships.slice(0, 4).map((membership, index) => (
                          <Badge key={index} variant="secondary" className="text-[10px]">{titleCase(membership.role)}</Badge>
                        ))}
                        {user.memberships.length > 4 && <Badge variant="muted" className="text-[10px]">+{user.memberships.length - 4}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      {user.donorProfile ? `${user.donorProfile.bloodGroup.replace('_', ' ')} · ${user.donorProfile.totalDonations}` : '—'}
                    </TableCell>
                    <TableCell><Badge variant={user.status === 'ACTIVE' ? 'success' : 'muted'}>{titleCase(user.status)}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{user.lastLoginAt ? formatDate(user.lastLoginAt, true) : 'Never'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataState>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> Page {page} of {data?.totalPages ?? 1}</p>
        <div className="flex gap-2">
          <button className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))} disabled={page >= (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}
