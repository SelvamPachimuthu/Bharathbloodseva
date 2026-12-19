'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Loader2, Siren } from 'lucide-react';
import { BLOOD_COMPONENTS, BLOOD_COMPONENT_LABELS, BLOOD_GROUPS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useSession } from '@/hooks/use-session';
import { useApi } from '@/hooks/use-api';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

interface CreatedRequest {
  id: string;
  requestNumber: string;
  status: string;
}

const initialForm = {
  patientName: '',
  patientAge: '',
  patientGender: 'MALE',
  contactPhone: '',
  bloodGroup: 'O_POSITIVE',
  component: 'PACKED_RED_CELLS',
  unitsRequired: '1',
  urgency: 'URGENT',
  cityId: '',
  pinCode: '',
  clinicalNotes: '',
  supportingDocumentKey: '',
};

export default function EmergencyPage() {
  const { session, loggedIn, loading: sessionLoading } = useSession();
  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const [form, setForm] = useState(initialForm);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedRequest | null>(null);

  const hospitalMemberships =
    session?.memberships.filter(
      (m) => m.facilityId && ['HOSPITAL_ADMIN', 'HOSPITAL_STAFF'].includes(m.role),
    ) ?? [];

  const update = (key: keyof typeof form, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!form.cityId) {
      setError('Select the city where blood is needed.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm the patient information statement.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiFetch<CreatedRequest>('/emergency-requests', {
        method: 'POST',
        body: JSON.stringify({
          patientName: form.patientName,
          patientAge: form.patientAge ? Number(form.patientAge) : undefined,
          patientGender: form.patientGender,
          contactPhone: form.contactPhone,
          bloodGroup: form.bloodGroup,
          component: form.component,
          unitsRequired: Number(form.unitsRequired),
          urgency: form.urgency,
          cityId: form.cityId,
          pinCode: form.pinCode || undefined,
          clinicalNotes: form.clinicalNotes || undefined,
          supportingDocumentKey: form.supportingDocumentKey || undefined,
          hospitalId: hospitalMemberships[0]?.facilityId ?? undefined,
        }),
      });
      setCreated(result);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container max-w-4xl py-10 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Emergency</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Request emergency blood</h1>
        <p className="mt-3 text-ink-500">
          A verified request is shared with matching blood banks in the city. Units are reserved only
          after a blood bank confirms availability.
        </p>
      </div>

      <Alert variant="destructive" className="mt-6">
        <AlertTriangle className="mb-1 inline h-4 w-4" />
        <AlertTitle>Life-threatening emergency?</AlertTitle>
        <AlertDescription>
          Call <strong>108</strong> first. RaktaSetu coordinates blood supply; it does not provide
          medical care or make transfusion decisions.
        </AlertDescription>
      </Alert>

      {!sessionLoading && !loggedIn && (
        <Card className="mt-6">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <Siren className="h-6 w-6 text-primary" />
            <p className="font-medium">Sign in to create an emergency request</p>
            <p className="text-sm text-muted-foreground">
              Requests are tied to a verified identity so blood banks can trust the requester.
            </p>
            <Link href="/login" className={buttonVariants()}>Sign in to continue</Link>
          </CardContent>
        </Card>
      )}

      {created && (
        <Card className="mt-6 border-teal-500/30 bg-teal-50">
          <CardContent className="p-6">
            <CheckCircle2 className="h-7 w-7 text-teal-600" />
            <h2 className="mt-3 text-lg font-semibold text-teal-700">Request submitted</h2>
            <p className="mt-1 text-sm text-teal-700">
              Request <strong>{created.requestNumber}</strong> is awaiting verification. Matching blood
              banks will be notified after verification, and you will receive updates.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/portal/requests/${created.id}`} className={buttonVariants()}>Track request</Link>
              <Link href="/availability" className={buttonVariants({ variant: 'outline' })}>Check availability</Link>
            </div>
          </CardContent>
        </Card>
      )}

      {!created && loggedIn && (
        <form onSubmit={submit} className="mt-6 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Patient and requirement</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="patientName">Patient name *</Label>
                <Input id="patientName" required value={form.patientName} onChange={(e) => update('patientName', e.target.value)} placeholder="Full name as on hospital record" />
                <p className="mt-1 text-[11px] text-muted-foreground">Encrypted at rest and shared only with authorized responders.</p>
              </div>
              <div>
                <Label htmlFor="patientAge">Age</Label>
                <Input id="patientAge" type="number" min={0} max={130} value={form.patientAge} onChange={(e) => update('patientAge', e.target.value)} />
              </div>
              <div>
                <Label>Gender</Label>
                <Select value={form.patientGender} onChange={(e) => update('patientGender', e.target.value)}>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div>
                <Label>Blood group needed *</Label>
                <Select value={form.bloodGroup} onChange={(e) => update('bloodGroup', e.target.value)}>
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>{BLOOD_GROUP_LABELS[group]}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Component *</Label>
                <Select value={form.component} onChange={(e) => update('component', e.target.value)}>
                  {BLOOD_COMPONENTS.map((component) => (
                    <option key={component} value={component}>{BLOOD_COMPONENT_LABELS[component]}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Units required *</Label>
                <Input type="number" min={1} max={20} required value={form.unitsRequired} onChange={(e) => update('unitsRequired', e.target.value)} />
              </div>
              <div>
                <Label>Urgency *</Label>
                <Select value={form.urgency} onChange={(e) => update('urgency', e.target.value)}>
                  <option value="CRITICAL">Critical – immediately</option>
                  <option value="URGENT">Urgent – within hours</option>
                  <option value="ROUTINE">Routine</option>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Location and contact</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>City *</Label>
                <Select value={form.cityId} onChange={(e) => update('cityId', e.target.value)}>
                  <option value="">Select city</option>
                  {cities?.map((city) => (
                    <option key={city.id} value={city.id}>{city.name}, {city.district.state.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="pinCode">PIN code</Label>
                <Input id="pinCode" inputMode="numeric" maxLength={6} value={form.pinCode} onChange={(e) => update('pinCode', e.target.value.replace(/\D/g, ''))} placeholder="600003" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="contactPhone">Contact phone *</Label>
                <Input id="contactPhone" required value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)} placeholder="+91 98400 12345" />
                <p className="mt-1 text-[11px] text-muted-foreground">Shared with the blood bank only after it confirms availability.</p>
              </div>
              {hospitalMemberships.length > 0 && (
                <p className="sm:col-span-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                  This request will be submitted on behalf of your hospital membership.
                </p>
              )}
              <div className="sm:col-span-2">
                <Label htmlFor="clinicalNotes">Clinical notes</Label>
                <Textarea id="clinicalNotes" value={form.clinicalNotes} onChange={(e) => update('clinicalNotes', e.target.value)} placeholder="Diagnosis, treating department, cross-match reference…" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="document">Supporting document reference</Label>
                <Input id="document" value={form.supportingDocumentKey} onChange={(e) => update('supportingDocumentKey', e.target.value)} placeholder="Hospital requisition / case sheet reference" />
              </div>
            </CardContent>
          </Card>

          <label className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-crimson-600" />
            <span>
              I confirm that the patient information is accurate, that I am the patient or an
              authorized hospital representative, and that I understand this request does not
              guarantee blood availability or compatibility.
            </span>
          </label>

          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit emergency request
          </Button>
        </form>
      )}
    </div>
  );
}
