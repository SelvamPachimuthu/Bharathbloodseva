'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, HeartHandshake, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { BLOOD_GROUPS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { apiFetch } from '@/lib/api';

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

const CONSENT_ITEMS = [
  {
    scope: 'EMERGENCY_CONTACT',
    title: 'Emergency contact sharing',
    description: 'Verified blood banks may contact me when a matching emergency request exists.',
  },
  {
    scope: 'DONATION_HISTORY',
    title: 'Donation history',
    description: 'Keep my donation history in my RaktaSetu account so I can view and export it.',
  },
  {
    scope: 'RESEARCH',
    title: 'Research (de-identified)',
    description: 'Use aggregated, de-identified data to improve blood availability planning.',
  },
  {
    scope: 'MARKETING',
    title: 'Updates and campaigns',
    description: 'Send me donation drive announcements and campaigns. Off by default.',
  },
] as const;

export default function DonatePage() {
  const { loggedIn, loading: sessionLoading } = useSession();
  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const [form, setForm] = useState({
    bloodGroup: 'O_POSITIVE',
    dateOfBirth: '',
    gender: 'FEMALE',
    weightKg: '',
    cityId: '',
    pinCode: '',
  });
  const [consents, setConsents] = useState<Record<string, boolean>>({
    EMERGENCY_CONTACT: true,
    DONATION_HISTORY: true,
    RESEARCH: false,
    MARKETING: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/donors/register', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: form.bloodGroup,
          dateOfBirth: form.dateOfBirth,
          gender: form.gender,
          weightKg: form.weightKg ? Number(form.weightKg) : undefined,
          cityId: form.cityId || undefined,
          pinCode: form.pinCode || undefined,
        }),
      });
      for (const [scope, granted] of Object.entries(consents)) {
        await apiFetch('/donors/me/consents', {
          method: 'POST',
          body: JSON.stringify({ scope, action: granted ? 'GRANTED' : 'REVOKED' }),
        });
      }
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-10 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Donate</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Become a blood donor</h1>
        <p className="mt-3 text-ink-500">
          One registration, and you decide exactly what is shared. Your blood group is public in
          aggregate availability; your contact details are not.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          {!sessionLoading && !loggedIn && (
            <Card>
              <CardContent className="flex flex-col items-start gap-3 p-6">
                <HeartHandshake className="h-6 w-6 text-primary" />
                <p className="font-medium">Sign in to register as a donor</p>
                <p className="text-sm text-muted-foreground">Your donor profile and consents belong to your account.</p>
                <Link href="/login" className={buttonVariants()}>Sign in</Link>
              </CardContent>
            </Card>
          )}

          {loggedIn && done && (
            <Card className="border-teal-500/30 bg-teal-50">
              <CardContent className="p-6">
                <CheckCircle2 className="h-7 w-7 text-teal-600" />
                <h2 className="mt-3 text-lg font-semibold text-teal-700">You are registered</h2>
                <p className="mt-1 text-sm text-teal-700">
                  Your donor profile and consent choices were saved. You can change consent or export
                  your data at any time.
                </p>
                <div className="mt-4 flex gap-2">
                  <Link href="/portal/donor" className={buttonVariants()}>Open donor profile</Link>
                  <Link href="/availability" className={buttonVariants({ variant: 'outline' })}>Find blood</Link>
                </div>
              </CardContent>
            </Card>
          )}

          {loggedIn && !done && (
            <form onSubmit={submit} className="space-y-5">
              <Card>
                <CardHeader><CardTitle className="text-lg">Donor details</CardTitle></CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Blood group *</Label>
                    <Select value={form.bloodGroup} onChange={(e) => update('bloodGroup', e.target.value)}>
                      {BLOOD_GROUPS.map((group) => (
                        <option key={group} value={group}>{BLOOD_GROUP_LABELS[group]}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="dob">Date of birth *</Label>
                    <Input id="dob" type="date" required value={form.dateOfBirth} onChange={(e) => update('dateOfBirth', e.target.value)} />
                  </div>
                  <div>
                    <Label>Gender *</Label>
                    <Select value={form.gender} onChange={(e) => update('gender', e.target.value)}>
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                      <option value="OTHER">Other</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="weight">Weight (kg)</Label>
                    <Input id="weight" type="number" min={30} max={250} value={form.weightKg} onChange={(e) => update('weightKg', e.target.value)} />
                  </div>
                  <div>
                    <Label>City</Label>
                    <Select value={form.cityId} onChange={(e) => update('cityId', e.target.value)}>
                      <option value="">Prefer not to say</option>
                      {cities?.map((city) => (
                        <option key={city.id} value={city.id}>{city.name}, {city.district.state.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="pin">PIN code</Label>
                    <Input id="pin" inputMode="numeric" maxLength={6} value={form.pinCode} onChange={(e) => update('pinCode', e.target.value.replace(/\D/g, ''))} />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Consent</CardTitle>
                  <p className="text-sm text-muted-foreground">Each scope is independent. You can change it later.</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {CONSENT_ITEMS.map((item) => (
                    <label key={item.scope} className="flex items-start gap-3 rounded-lg border p-3">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 accent-crimson-600"
                        checked={consents[item.scope]}
                        onChange={(e) => setConsents((prev) => ({ ...prev, [item.scope]: e.target.checked }))}
                      />
                      <span>
                        <span className="block text-sm font-medium">{item.title}</span>
                        <span className="block text-xs text-muted-foreground">{item.description}</span>
                      </span>
                    </label>
                  ))}
                </CardContent>
              </Card>

              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

              <Button type="submit" size="lg" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Register as donor
              </Button>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardContent className="p-5 text-sm">
              <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-teal-600" /> Your privacy</p>
              <ul className="mt-2 space-y-2 text-muted-foreground">
                <li>Contact details are shared only with consent.</li>
                <li>Consent changes are append-only and take effect immediately.</li>
                <li>You can export your donor data at any time.</li>
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-sm">
              <p className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4 text-teal-600" /> Before you donate</p>
              <p className="mt-2 text-muted-foreground">
                Final donor eligibility (haemoglobin, screening, medication, travel and other medical
                factors) is decided by the blood bank&apos;s licensed medical team. RaktaSetu does not
                certify eligibility.
              </p>
            </CardContent>
          </Card>
          <Card className="bg-sand-100">
            <CardContent className="p-5 text-sm">
              <p className="font-semibold">Where can I donate?</p>
              <p className="mt-1 text-muted-foreground">Find a verified blood bank near you.</p>
              <Link href="/blood-banks" className={buttonVariants({ variant: 'outline' })}>Open directory</Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
