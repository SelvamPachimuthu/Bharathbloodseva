'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarHeart, Download, HeartHandshake, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { apiFetch } from '@/lib/api';
import { formatDate } from '@/lib/format';

interface Consent {
  scope: string;
  granted: boolean;
  updatedAt: string | null;
}

interface DonorProfile {
  id: string;
  bloodGroup: string;
  dateOfBirth: string;
  gender: string;
  weightKg: string | null;
  cityId: string | null;
  pinCode: string | null;
  lastDonationAt: string | null;
  nextEligibleAt: string | null;
  totalDonations: number;
  isEligible: boolean;
  emergencyContactable: boolean;
  consents: Consent[];
  donations: Array<{
    id: string;
    donatedAt: string;
    bloodGroup: string;
    component: string;
    status: string;
    facility: { name: string; city: { name: string } };
  }>;
}

interface City {
  id: string;
  name: string;
  district: { state: { name: string } };
}

const CONSENT_META: Record<string, { title: string; description: string }> = {
  EMERGENCY_CONTACT: {
    title: 'Emergency contact sharing',
    description: 'Verified blood banks may contact you for a matching emergency request.',
  },
  DONATION_HISTORY: {
    title: 'Donation history',
    description: 'Keep your donation history in your RaktaSetu account.',
  },
  RESEARCH: {
    title: 'Research (de-identified)',
    description: 'Use aggregated, de-identified data for planning and research.',
  },
  MARKETING: {
    title: 'Campaigns and updates',
    description: 'Donation drive announcements. Off by default.',
  },
};

export default function DonorPortalPage() {
  const { data: profile, loading, error, reload } = useApi<DonorProfile>('/donors/me');
  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const [busyScope, setBusyScope] = useState<string | null>(null);
  const [edit, setEdit] = useState({ weightKg: '', pinCode: '', cityId: '' });
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const toggleConsent = async (consent: Consent) => {
    setBusyScope(consent.scope);
    setActionError(null);
    try {
      await apiFetch('/donors/me/consents', {
        method: 'POST',
        body: JSON.stringify({ scope: consent.scope, action: consent.granted ? 'REVOKED' : 'GRANTED' }),
      });
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusyScope(null);
    }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setActionError(null);
    try {
      await apiFetch('/donors/me', {
        method: 'PATCH',
        body: JSON.stringify({
          weightKg: edit.weightKg ? Number(edit.weightKg) : undefined,
          pinCode: edit.pinCode || undefined,
          cityId: edit.cityId || undefined,
        }),
      });
      reload();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const exportData = async () => {
    const data = await apiFetch('/donors/me/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `raktasetu-donor-export-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const isMissingProfile = !!error && /not found/i.test(error);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Donor"
        title="Donor profile"
        description="Your blood group, consent choices, donation history and data export."
        actions={
          <Button variant="outline" onClick={() => void exportData()}>
            <Download className="h-4 w-4" /> Export my data
          </Button>
        }
      />

      {actionError && <p className="rounded-lg border border-destructive/30 bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}

      <DataState
        loading={loading}
        error={isMissingProfile ? null : error}
        isEmpty={isMissingProfile}
        emptyTitle="No donor profile yet"
        emptyDescription={error ?? 'Register as a donor to manage consent and donation history.'}
        emptyAction={<Link href="/donate" className={buttonVariants()}>Register as a donor</Link>}
        loadingRows={3}
      >
        {profile && (
          <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-5">
              <Card>
                <CardHeader><CardTitle className="text-base">Donor summary</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex flex-wrap items-center gap-4">
                    <BloodGroupBadge group={profile.bloodGroup} className="h-14 min-w-14 text-xl" />
                    <div>
                      <p className="text-lg font-semibold">{profile.totalDonations} donation(s)</p>
                      <p className="text-sm text-muted-foreground">
                        Last donated {formatDate(profile.lastDonationAt)} · Earliest next window {formatDate(profile.nextEligibleAt)}
                      </p>
                    </div>
                    <Badge variant={profile.emergencyContactable ? 'success' : 'muted'} className="ml-auto">
                      {profile.emergencyContactable ? 'Emergency-contactable' : 'Not contactable'}
                    </Badge>
                  </div>
                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">City</p>
                      <p className="mt-0.5 flex items-center gap-1 font-medium"><MapPin className="h-3.5 w-3.5 text-primary" /> {cities?.find((c) => c.id === profile.cityId)?.name ?? 'Not set'}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Gender</p>
                      <p className="mt-0.5 font-medium">{profile.gender.toLowerCase()}</p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Weight</p>
                      <p className="mt-0.5 font-medium">{profile.weightKg ? `${profile.weightKg} kg` : 'Not set'}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    The next-donation window is an operational interval, not a medical clearance. The
                    blood bank&apos;s medical team determines eligibility.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Donation history</CardTitle></CardHeader>
                <CardContent>
                  {profile.donations.length === 0 && <p className="text-sm text-muted-foreground">No donations recorded yet.</p>}
                  <div className="divide-y">
                    {profile.donations.map((donation) => (
                      <div key={donation.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <div>
                          <p className="font-medium">{donation.facility.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {donation.facility.city.name} · {donation.component.replaceAll('_', ' ').toLowerCase()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm">{formatDate(donation.donatedAt)}</p>
                          <Badge variant="success">{donation.status.toLowerCase()}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Update details</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="weight">Weight (kg)</Label>
                      <Input id="weight" type="number" value={edit.weightKg} onChange={(e) => setEdit((prev) => ({ ...prev, weightKg: e.target.value }))} placeholder={profile.weightKg ?? ''} />
                    </div>
                    <div>
                      <Label>City</Label>
                      <Select value={edit.cityId} onChange={(e) => setEdit((prev) => ({ ...prev, cityId: e.target.value }))}>
                        <option value="">Keep current</option>
                        {cities?.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="pin">PIN code</Label>
                      <Input id="pin" maxLength={6} value={edit.pinCode} onChange={(e) => setEdit((prev) => ({ ...prev, pinCode: e.target.value.replace(/\D/g, '') }))} placeholder={profile.pinCode ?? ''} />
                    </div>
                    <div className="sm:col-span-3">
                      <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base"><Lock className="h-4 w-4 text-primary" /> Consent settings</CardTitle>
                  <p className="text-sm text-muted-foreground">Each scope is independent and revocable.</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {profile.consents.map((consent) => {
                    const meta = CONSENT_META[consent.scope];
                    return (
                      <div key={consent.scope} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">{meta?.title ?? consent.scope}</p>
                            <p className="text-xs text-muted-foreground">{meta?.description}</p>
                          </div>
                          <button
                            role="switch"
                            aria-checked={consent.granted}
                            aria-label={`${meta?.title ?? consent.scope} consent`}
                            disabled={busyScope === consent.scope}
                            onClick={() => void toggleConsent(consent)}
                            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${consent.granted ? 'bg-teal-600' : 'bg-muted-foreground/30'}`}
                          >
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${consent.granted ? 'left-[22px]' : 'left-0.5'}`} />
                          </button>
                        </div>
                        <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                          {consent.granted ? 'Granted' : 'Revoked'}{consent.updatedAt ? ` · ${formatDate(consent.updatedAt)}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="bg-sand-100">
                <CardContent className="space-y-2 p-4 text-xs text-muted-foreground">
                  <p className="flex items-center gap-1.5 font-medium text-foreground"><ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> How your data is used</p>
                  <p>Contact details are shared only when emergency-contact consent is granted. Consent changes are append-only and take effect immediately.</p>
                  <p className="flex items-center gap-1.5"><CalendarHeart className="h-3.5 w-3.5" /> Donation eligibility is confirmed at the blood bank.</p>
                  <Link href="/blood-banks" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                    <HeartHandshake className="h-3.5 w-3.5" /> Find a blood bank
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </DataState>
    </div>
  );
}
