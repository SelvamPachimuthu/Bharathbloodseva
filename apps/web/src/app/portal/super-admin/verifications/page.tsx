'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, Clock, HeartPulse, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { apiFetch } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Facility {
  id: string;
  name: string;
  registrationNumber: string;
  licenseNumber?: string | null;
  phone: string;
  email: string;
  addressLine: string;
  pinCode: string;
  verificationStatus: string;
  createdAt: string;
  city: { name: string };
}

interface Queue {
  bloodBanks: Facility[];
  hospitals: Facility[];
  total: number;
}

export default function VerificationsPage() {
  const [status, setStatus] = useState('OPEN');
  const { data, loading, error, reload } = useApi<Queue>(
    `/admin/verifications?status=${status}&type=all`,
  );
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const decide = async (kind: 'blood-bank' | 'hospital', id: string, decision: 'VERIFIED' | 'REJECTED' | 'SUSPENDED') => {
    setBusy(id);
    setMessage(null);
    try {
      await apiFetch(`/${kind === 'blood-bank' ? 'blood-banks' : 'hospitals'}/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason: decision === 'VERIFIED' ? undefined : reason || undefined }),
      });
      setMessage({ tone: 'success', text: `${kind === 'blood-bank' ? 'Blood bank' : 'Hospital'} ${decision.toLowerCase()}.` });
      setRejecting(null);
      setReason('');
      reload();
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const rows = [
    ...(data?.bloodBanks ?? []).map((facility) => ({ ...facility, kind: 'blood-bank' as const })),
    ...(data?.hospitals ?? []).map((facility) => ({ ...facility, kind: 'hospital' as const })),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="Facility verification"
        description="Review registration and licence details before a facility's inventory becomes publicly visible."
        actions={<Link href="/portal/super-admin" className={buttonVariants({ variant: 'outline' })}>Back to overview</Link>}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-48">
          {[
            ['OPEN', 'Open queue'],
            ['PENDING', 'Pending'],
            ['UNDER_REVIEW', 'Under review'],
            ['VERIFIED', 'Verified'],
            ['REJECTED', 'Rejected'],
            ['SUSPENDED', 'Suspended'],
          ].map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Badge variant="muted">{data?.total ?? 0} facilities</Badge>
        <p className="text-xs text-muted-foreground">Verification is an additional review, not a substitute for statutory licensing.</p>
      </div>

      {message && (
        <Alert variant={message.tone === 'success' ? 'success' : 'destructive'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <DataState loading={loading} error={error} isEmpty={rows.length === 0} emptyTitle={`No ${status.toLowerCase()} facilities`} loadingRows={4}>
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((facility) => {
            const key = `${facility.kind}-${facility.id}`;
            return (
              <Card key={key}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson-50 text-primary">
                        {facility.kind === 'blood-bank' ? <Building2 className="h-5 w-5" /> : <HeartPulse className="h-5 w-5" />}
                      </span>
                      <div>
                        <h3 className="font-semibold leading-snug">{facility.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {facility.kind === 'blood-bank' ? 'Blood bank' : 'Hospital'} · Reg. {facility.registrationNumber}
                        </p>
                      </div>
                    </div>
                    <Badge variant={facility.verificationStatus === 'VERIFIED' ? 'success' : facility.verificationStatus === 'REJECTED' ? 'destructive' : 'warning'}>
                      {titleCase(facility.verificationStatus)}
                    </Badge>
                  </div>

                  <div className="mt-4 grid gap-1.5 text-sm">
                    <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-primary" /> {facility.addressLine}, {facility.city.name} – {facility.pinCode}</p>
                    <p className="text-xs text-muted-foreground">{facility.phone} · {facility.email}</p>
                    {facility.licenseNumber && <p className="text-xs text-muted-foreground">Licence: {facility.licenseNumber}</p>}
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> Registered {formatDate(facility.createdAt)}</p>
                  </div>

                  {rejecting === key ? (
                    <div className="mt-4 space-y-2 rounded-lg border border-destructive/30 p-3">
                      <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for rejection (recorded in the audit log)" />
                      <div className="flex gap-2">
                        <Button size="sm" variant="destructive" disabled={busy !== null || reason.trim().length < 3} onClick={() => void decide(facility.kind, facility.id, 'REJECTED')}>
                          Confirm rejection
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRejecting(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {facility.verificationStatus !== 'VERIFIED' && (
                        <Button size="sm" disabled={busy !== null} onClick={() => void decide(facility.kind, facility.id, 'VERIFIED')}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                      {facility.verificationStatus !== 'REJECTED' && (
                        <Button size="sm" variant="outline" className="text-destructive" onClick={() => { setRejecting(key); setReason(''); }}>
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      )}
                      {facility.verificationStatus === 'VERIFIED' && (
                        <Button size="sm" variant="ghost" onClick={() => void decide(facility.kind, facility.id, 'SUSPENDED')}>
                          Suspend
                        </Button>
                      )}
                      <Link
                        href={facility.kind === 'blood-bank' ? `/blood-banks/${facility.id}` : '/hospitals'}
                        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'ml-auto')}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Details
                      </Link>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </DataState>
    </div>
  );
}
