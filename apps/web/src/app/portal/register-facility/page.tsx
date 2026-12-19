'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, HeartPulse, Loader2, ShieldCheck } from 'lucide-react';
import { BLOOD_COMPONENTS, BLOOD_COMPONENT_LABELS } from '@raktasetu/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

interface CreatedFacility {
  id: string;
  name: string;
  verificationStatus: string;
}

const initialForm = {
  name: '',
  registrationNumber: '',
  licenseNumber: '',
  licenseExpiry: '',
  cityId: '',
  pinCode: '',
  addressLine: '',
  phone: '',
  emergencyPhone: '',
  email: '',
  website: '',
  operatingHours: '',
  type: 'GOVERNMENT',
  beds: '',
  hasBloodStorage: false,
};

export default function RegisterFacilityPage() {
  const { session, loading } = useSession();
  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const [kind, setKind] = useState<'blood-bank' | 'hospital'>('blood-bank');
  const [form, setForm] = useState(initialForm);
  const [services, setServices] = useState<string[]>(['WHOLE_BLOOD', 'PACKED_RED_CELLS']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedFacility | null>(null);

  const update = (key: keyof typeof form, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));
  const canRegister = session?.permissions.includes('facility:manage') ?? false;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body =
        kind === 'blood-bank'
          ? {
              name: form.name,
              registrationNumber: form.registrationNumber,
              licenseNumber: form.licenseNumber,
              licenseExpiry: form.licenseExpiry ? new Date(form.licenseExpiry).toISOString() : undefined,
              cityId: form.cityId,
              pinCode: form.pinCode,
              addressLine: form.addressLine,
              phone: form.phone,
              emergencyPhone: form.emergencyPhone || undefined,
              email: form.email,
              website: form.website || undefined,
              operatingHours: form.operatingHours || undefined,
              services,
            }
          : {
              name: form.name,
              registrationNumber: form.registrationNumber,
              type: form.type,
              cityId: form.cityId,
              pinCode: form.pinCode,
              addressLine: form.addressLine,
              phone: form.phone,
              email: form.email,
              website: form.website || undefined,
              hasBloodStorage: form.hasBloodStorage,
              beds: form.beds ? Number(form.beds) : undefined,
            };
      const result = await apiFetch<CreatedFacility>(`/${kind === 'blood-bank' ? 'blood-banks' : 'hospitals'}`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setCreated(result);
      setForm(initialForm);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Facility registration" title="Registration submitted" />
        <Card className="border-teal-500/30 bg-teal-50">
          <CardContent className="p-6">
            <CheckCircle2 className="h-8 w-8 text-teal-600" />
            <h2 className="mt-3 text-lg font-semibold text-teal-700">{created.name} submitted for verification</h2>
            <p className="mt-1 text-sm text-teal-700">
              Status: <strong>{created.verificationStatus}</strong>. A platform administrator reviews your
              registration and licence details. Your inventory becomes publicly visible only after verification.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/portal" className={buttonVariants()}>Back to workspace</Link>
              <button className={buttonVariants({ variant: 'outline' })} onClick={() => setCreated(null)}>
                Register another facility
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Facility registration"
        title="Register a blood bank or hospital"
        description="Submit your statutory registration and licence details. Verification is reviewed by the platform administration."
      />

      {!loading && !canRegister && (
        <Alert variant="warning">
          <AlertDescription>
            Your current role cannot register facilities. Sign in as a blood bank owner, hospital
            administrator or platform administrator. Public users can still search availability and
            raise emergency requests.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex rounded-lg border bg-card p-1">
        <button
          onClick={() => setKind('blood-bank')}
          className={cn('flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium', kind === 'blood-bank' && 'bg-crimson-50 text-primary')}
        >
          <Building2 className="h-4 w-4" /> Blood bank
        </button>
        <button
          onClick={() => setKind('hospital')}
          className={cn('flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium', kind === 'hospital' && 'bg-crimson-50 text-primary')}
        >
          <HeartPulse className="h-4 w-4" /> Hospital
        </button>
      </div>

      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

      <form onSubmit={submit} className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-lg">Identity and licensing</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Facility name *</Label>
              <Input required value={form.name} onChange={(e) => update('name', e.target.value)} />
            </div>
            <div>
              <Label>Registration number *</Label>
              <Input required value={form.registrationNumber} onChange={(e) => update('registrationNumber', e.target.value)} />
            </div>
            {kind === 'blood-bank' ? (
              <>
                <div>
                  <Label>Blood centre licence number *</Label>
                  <Input required value={form.licenseNumber} onChange={(e) => update('licenseNumber', e.target.value)} />
                </div>
                <div>
                  <Label>Licence expiry</Label>
                  <Input type="date" value={form.licenseExpiry} onChange={(e) => update('licenseExpiry', e.target.value)} />
                </div>
                <div>
                  <Label>Operating hours</Label>
                  <Input value={form.operatingHours} onChange={(e) => update('operatingHours', e.target.value)} placeholder="24x7" />
                </div>
              </>
            ) : (
              <>
                <div>
                  <Label>Hospital type *</Label>
                  <Select value={form.type} onChange={(e) => update('type', e.target.value)}>
                    <option value="GOVERNMENT">Government</option>
                    <option value="PRIVATE">Private</option>
                    <option value="TRUST">Trust</option>
                    <option value="MUNICIPAL">Municipal</option>
                  </Select>
                </div>
                <div>
                  <Label>Beds</Label>
                  <Input type="number" min={0} value={form.beds} onChange={(e) => update('beds', e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.hasBloodStorage} onChange={(e) => update('hasBloodStorage', e.target.checked)} />
                  Has blood storage
                </label>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Location and contact</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>City *</Label>
              <Select required value={form.cityId} onChange={(e) => update('cityId', e.target.value)}>
                <option value="">Select city</option>
                {(cities ?? []).map((city) => (
                  <option key={city.id} value={city.id}>{city.name}, {city.district.state.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>PIN code *</Label>
              <Input required inputMode="numeric" maxLength={6} value={form.pinCode} onChange={(e) => update('pinCode', e.target.value.replace(/\D/g, ''))} />
            </div>
            <div className="sm:col-span-2">
              <Label>Address *</Label>
              <Input required value={form.addressLine} onChange={(e) => update('addressLine', e.target.value)} />
            </div>
            <div>
              <Label>Phone *</Label>
              <Input required value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+91…" />
            </div>
            <div>
              <Label>{kind === 'blood-bank' ? 'Emergency phone' : 'Alternate phone'}</Label>
              <Input value={form.emergencyPhone} onChange={(e) => update('emergencyPhone', e.target.value)} />
            </div>
            <div>
              <Label>Email *</Label>
              <Input required type="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
            </div>
            <div>
              <Label>Website</Label>
              <Input value={form.website} onChange={(e) => update('website', e.target.value)} placeholder="https://" />
            </div>
          </CardContent>
        </Card>

        {kind === 'blood-bank' && (
          <Card>
            <CardHeader><CardTitle className="text-lg">Services offered</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {BLOOD_COMPONENTS.map((component) => (
                <label key={component} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={services.includes(component)}
                    onChange={(e) =>
                      setServices((prev) => e.target.checked ? [...prev, component] : prev.filter((item) => item !== component))
                    }
                  />
                  {BLOOD_COMPONENT_LABELS[component]}
                </label>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={busy || !canRegister}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit for verification
          </Button>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Reviewed by platform administrators
          </p>
        </div>
      </form>
    </div>
  );
}
