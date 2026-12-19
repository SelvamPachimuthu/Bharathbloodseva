'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Building2,
  Droplets,
  HeartPulse,
  MapPin,
  Play,
  Plus,
  ScrollText,
  ShieldCheck,
  Siren,
  Users,
  Wallet,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { StatCard } from '@/components/domain/stat-card';
import { DataState, MiniBar, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { apiFetch } from '@/lib/api';
import { titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface PlatformOverview {
  tenants: number;
  users: number;
  donors: number;
  bloodBanks: number;
  hospitals: number;
  pendingVerifications: { bloodBanks: number; hospitals: number };
  unitsByStatus: Record<string, number>;
  emergencyRequestsByStatus: Record<string, number>;
  subscriptionsByStatus: Record<string, number>;
  auditsLast24h: number;
  generatedAt: string;
}

interface VerificationQueue {
  bloodBanks: Array<{ id: string; name: string; registrationNumber: string; city: { name: string } }>;
  hospitals: Array<{ id: string; name: string; registrationNumber: string; city: { name: string } }>;
  total: number;
}

interface Plan {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMonthly: string;
  currency: string;
}

interface State {
  id: string;
  name: string;
}

interface District {
  id: string;
  name: string;
}

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

const JOBS = [
  { job: 'expiry-scan', label: 'Expiry scan' },
  { job: 'expire-reservations', label: 'Expire reservations' },
  { job: 'expire-requests', label: 'Expire requests' },
  { job: 'low-stock', label: 'Low-stock alerts' },
  { job: 'snapshot', label: 'Inventory snapshot' },
];

export default function SuperAdminPage() {
  const { session } = useSession();
  const overview = useApi<PlatformOverview>(session ? '/admin/platform-overview' : null);
  const verifications = useApi<VerificationQueue>(session ? '/admin/verifications?status=PENDING&type=all' : null);
  const plans = useApi<Plan[]>('/billing/plans', { auth: false });
  const states = useApi<State[]>('/regions/states', { auth: false });
  const cities = useApi<City[]>('/regions/cities', { auth: false });

  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [cityName, setCityName] = useState('');
  const [pinCityId, setPinCityId] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [regionMessage, setRegionMessage] = useState<string | null>(null);
  const [jobBusy, setJobBusy] = useState<string | null>(null);
  const [jobResult, setJobResult] = useState<{ job: string; result: unknown } | null>(null);

  const districts = useApi<District[]>(stateId ? `/regions/states/${stateId}/districts` : null, {
    auth: false,
  });

  const createCity = async (event: React.FormEvent) => {
    event.preventDefault();
    setRegionMessage(null);
    try {
      await apiFetch('/regions/cities', { method: 'POST', body: JSON.stringify({ districtId, name: cityName }) });
      setRegionMessage(`City "${cityName}" created.`);
      setCityName('');
      cities.reload();
    } catch (err) {
      setRegionMessage((err as Error).message);
    }
  };

  const createPinCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setRegionMessage(null);
    try {
      await apiFetch('/regions/pin-codes', { method: 'POST', body: JSON.stringify({ cityId: pinCityId, code: pinCode }) });
      setRegionMessage(`PIN code ${pinCode} added.`);
      setPinCode('');
    } catch (err) {
      setRegionMessage((err as Error).message);
    }
  };

  const runJob = async (job: string) => {
    setJobBusy(job);
    setJobResult(null);
    try {
      const result = await apiFetch(`/admin/jobs/${job}`, { method: 'POST', body: JSON.stringify({ job }) });
      setJobResult({ job, result });
      overview.reload();
    } catch (err) {
      setJobResult({ job, result: { error: (err as Error).message } });
    } finally {
      setJobBusy(null);
    }
  };

  const units = overview.data?.unitsByStatus ?? {};
  const unitMax = Math.max(1, ...Object.values(units));
  const requests = overview.data?.emergencyRequestsByStatus ?? {};
  const requestMax = Math.max(1, ...Object.values(requests));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super admin"
        title="Platform overview"
        description="Every tenant, facility, registered user, inventory signal and emergency request across RaktaSetu."
        actions={
          <>
            <Link href="/portal/super-admin/verifications" className={buttonVariants({ variant: 'outline' })}>
              <ShieldCheck className="h-4 w-4" /> Verification queue
            </Link>
            <Link href="/portal/super-admin/emergency" className={buttonVariants()}>
              <Siren className="h-4 w-4" /> Emergency monitor
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Tenants" value={overview.data?.tenants ?? '—'} icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Registered users" value={overview.data?.users ?? '—'} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Blood banks" value={overview.data?.bloodBanks ?? '—'} icon={<Droplets className="h-5 w-5" />} tone="primary" />
        <StatCard label="Hospitals" value={overview.data?.hospitals ?? '—'} icon={<HeartPulse className="h-5 w-5" />} />
        <StatCard label="Registered donors" value={overview.data?.donors ?? '—'} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Pending verifications" value={(overview.data?.pendingVerifications.bloodBanks ?? 0) + (overview.data?.pendingVerifications.hospitals ?? 0)} hint={`${overview.data?.pendingVerifications.bloodBanks ?? 0} banks · ${overview.data?.pendingVerifications.hospitals ?? 0} hospitals`} icon={<ShieldCheck className="h-5 w-5" />} tone="warning" />
        <StatCard label="Audit events (24h)" value={overview.data?.auditsLast24h ?? '—'} icon={<ScrollText className="h-5 w-5" />} />
        <StatCard label="Active subscriptions" value={overview.data?.subscriptionsByStatus.ACTIVE ?? 0} hint="Central billing mirror" icon={<Wallet className="h-5 w-5" />} tone="accent" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Droplets className="h-4 w-4 text-primary" /> Units by status</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(units).length === 0 && <p className="text-sm text-muted-foreground">No units yet.</p>}
            {Object.entries(units).map(([status, count]) => (
              <div key={status}>
                <div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">{titleCase(status)}</span><span className="font-medium tabular-nums">{count}</span></div>
                <MiniBar value={count} max={unitMax} tone={status === 'AVAILABLE' ? 'accent' : status === 'RESERVED' ? 'warning' : 'primary'} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Siren className="h-4 w-4 text-primary" /> Emergency requests</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(requests).length === 0 && <p className="text-sm text-muted-foreground">No requests yet.</p>}
            {Object.entries(requests).map(([status, count]) => (
              <div key={status}>
                <div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">{titleCase(status)}</span><span className="font-medium tabular-nums">{count}</span></div>
                <MiniBar value={count} max={requestMax} tone={['FULFILLED'].includes(status) ? 'accent' : ['UNFULFILLED', 'REJECTED', 'EXPIRED'].includes(status) ? 'primary' : 'warning'} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" /> Verification queue</CardTitle>
            <Badge variant="warning">{verifications.data?.total ?? 0}</Badge>
          </CardHeader>
          <CardContent>
            <DataState loading={verifications.loading} error={verifications.error} isEmpty={(verifications.data?.total ?? 0) === 0} emptyTitle="Queue is clear" loadingRows={3}>
              <div className="space-y-2">
                {[...(verifications.data?.bloodBanks ?? []).map((f) => ({ ...f, kind: 'Blood bank' })), ...(verifications.data?.hospitals ?? []).map((f) => ({ ...f, kind: 'Hospital' }))].slice(0, 6).map((facility) => (
                  <div key={`${facility.kind}-${facility.id}`} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{facility.name}</p>
                      <p className="text-[10px] text-muted-foreground">{facility.kind} · {facility.city.name}</p>
                    </div>
                    <Link href="/portal/super-admin/verifications" className="shrink-0 text-xs font-medium text-primary hover:underline">Review</Link>
                  </div>
                ))}
              </div>
              <Link href="/portal/super-admin/verifications" className="mt-3 inline-flex text-xs font-medium text-primary hover:underline">Open full queue →</Link>
            </DataState>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4 text-primary" /> City and district administration</CardTitle>
            <p className="text-sm text-muted-foreground">Cities and PIN codes power location search and administrative scoping.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {regionMessage && <Alert variant="info"><AlertDescription>{regionMessage}</AlertDescription></Alert>}
            <form onSubmit={createCity} className="grid gap-2 sm:grid-cols-4">
              <div>
                <Label className="text-xs">State</Label>
                <Select value={stateId} onChange={(event) => { setStateId(event.target.value); setDistrictId(''); }}>
                  <option value="">Select</option>
                  {(states.data ?? []).map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">District</Label>
                <Select value={districtId} onChange={(event) => setDistrictId(event.target.value)} disabled={!stateId}>
                  <option value="">Select</option>
                  {(districts.data ?? []).map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">City name</Label>
                <Input value={cityName} onChange={(event) => setCityName(event.target.value)} placeholder="New city" />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={!districtId || cityName.trim().length < 2}><Plus className="h-4 w-4" /> Add</Button>
              </div>
            </form>

            <form onSubmit={createPinCode} className="grid gap-2 border-t pt-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Label className="text-xs">City</Label>
                <Select value={pinCityId} onChange={(event) => setPinCityId(event.target.value)}>
                  <option value="">Select city</option>
                  {(cities.data ?? []).map((city) => <option key={city.id} value={city.id}>{city.name}, {city.district.state.name}</option>)}
                </Select>
              </div>
              <div>
                <Label className="text-xs">PIN code</Label>
                <Input value={pinCode} onChange={(event) => setPinCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="600001" />
              </div>
              <div className="flex items-end">
                <Button type="submit" variant="outline" className="w-full" disabled={!pinCityId || pinCode.length !== 6}>Add PIN</Button>
              </div>
            </form>

            <div className="max-h-40 overflow-y-auto rounded-lg border">
              {(cities.data ?? []).map((city) => (
                <div key={city.id} className="flex items-center justify-between border-b px-3 py-1.5 text-xs last:border-0">
                  <span>{city.name}</span>
                  <span className="text-muted-foreground">{city.district.name}, {city.district.state.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Wallet className="h-4 w-4 text-primary" /> RaktaSetu subscriptions</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(plans.data ?? []).map((plan) => (
                <div key={plan.id} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">{plan.name}</p>
                    <p className="text-[11px] text-muted-foreground">{plan.description}</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold">₹{Number(plan.priceMonthly).toLocaleString('en-IN')}<span className="text-[10px] font-normal text-muted-foreground">/mo</span></p>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground">Plans are billed by the central billing service. RaktaSetu mirrors the subscription state.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Play className="h-4 w-4 text-primary" /> Maintenance jobs</CardTitle></CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1.5">
                {JOBS.map((item) => (
                  <Button key={item.job} size="sm" variant="outline" disabled={jobBusy !== null} onClick={() => void runJob(item.job)}>
                    {jobBusy === item.job ? 'Running…' : item.label}
                  </Button>
                ))}
              </div>
              {jobResult && (
                <pre className="mt-3 max-h-44 overflow-auto rounded-lg bg-ink p-3 text-[11px] text-white">
                  {jobResult.job}: {JSON.stringify(jobResult.result, null, 2)}
                </pre>
              )}
              <p className="mt-2 text-[11px] text-muted-foreground">The same jobs run automatically in the worker service.</p>
            </CardContent>
          </Card>

          <Card className="bg-sand-100">
            <CardContent className="flex items-center gap-3 p-4 text-xs text-muted-foreground">
              <Activity className="h-4 w-4 shrink-0 text-teal-600" />
              Platform data generated {overview.data?.generatedAt ? new Date(overview.data.generatedAt).toLocaleString('en-IN') : '—'}.
              <Link href="/portal/super-admin/audit" className={cn('ml-auto shrink-0 font-medium text-primary hover:underline')}>Audit</Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
