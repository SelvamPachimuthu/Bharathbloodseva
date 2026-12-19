'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Hospital,
  MapPin,
  Phone,
  ShieldCheck,
  Siren,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { RequestStatusBadge, UrgencyBadge } from '@/components/domain/request-status-badge';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { useSession } from '@/hooks/use-session';
import { apiFetch } from '@/lib/api';
import { formatDate, timeAgo, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface RequestDetail {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  cityId: string;
  cityName: string | null;
  pinCode: string | null;
  isRequester: boolean;
  hospital: { id: string; name: string } | null;
  createdAt: string;
  slaDueAt: string | null;
  closedAt: string | null;
  patientName: string | null;
  patientAge: number | null;
  contactPhone: string | null;
  clinicalNotes: string | null;
  canViewPatientDetails: boolean;
  responses: Array<{
    id: string;
    facilityId: string;
    facilityName: string | null;
    facilityPhone: string | null;
    status: string;
    unitsConfirmed: number;
    respondedAt: string | null;
  }>;
  events?: Array<{
    eventType: string;
    fromStatus: string | null;
    toStatus: string | null;
    notes: string | null;
    createdAt: string;
  }>;
}

interface UnitRow {
  id: string;
  uniqueUnitId: string;
  bloodGroup: string;
  component: string;
  expiryDate: string;
  isEligible: boolean;
}

const TERMINAL = ['FULFILLED', 'UNFULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'];

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { session } = useSession();
  const { data, loading, error, reload } = useApi<RequestDetail>(id ? `/emergency-requests/${id}` : null);
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [declineReason, setDeclineReason] = useState('');
  const [showDecline, setShowDecline] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const myFacilityIds = (session?.memberships ?? []).map((m) => m.facilityId).filter(Boolean) as string[];
  const pendingResponse = data?.responses.find(
    (response) => myFacilityIds.includes(response.facilityId) && response.status === 'NOTIFIED',
  );

  const { data: units, reload: reloadUnits } = useApi<{ items: UnitRow[] }>(
    pendingResponse && data
      ? `/inventory/units?facilityId=${pendingResponse.facilityId}&status=AVAILABLE&bloodGroup=${data.bloodGroup}&component=${data.component}&pageSize=50`
      : null,
  );
  const eligibleUnits = (units?.items ?? []).filter((unit) => unit.isEligible);

  const run = async (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      reload();
      after?.();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmAvailability = () =>
    pendingResponse &&
    run(
      () =>
        apiFetch(`/emergency-requests/${id}/facilities/${pendingResponse.facilityId}/confirm`, {
          method: 'POST',
          body: JSON.stringify({ unitIds: selectedUnits }),
        }),
      () => {
        setSelectedUnits([]);
        reloadUnits();
      },
    );

  const decline = () =>
    pendingResponse &&
    run(
      () =>
        apiFetch(`/emergency-requests/${id}/facilities/${pendingResponse.facilityId}/decline`, {
          method: 'POST',
          body: JSON.stringify({ reason: declineReason }),
        }),
      () => setShowDecline(false),
    );

  const cancelRequest = () =>
    run(
      () =>
        apiFetch(`/emergency-requests/${id}/cancel`, {
          method: 'POST',
          body: JSON.stringify({ reason: cancelReason || undefined }),
        }),
      () => setShowCancel(false),
    );

  const canCancel =
    data &&
    !TERMINAL.includes(data.status) &&
    (data.isRequester || (data.hospital && myFacilityIds.includes(data.hospital.id)));

  return (
    <div className="space-y-5">
      <Link href="/portal/requests" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All requests
      </Link>

      <DataState loading={loading} error={error} loadingRows={5}>
        {data && (
          <>
            <PageHeader
              eyebrow={`Request ${data.requestNumber}`}
              title={`${titleCase(data.component)} · ${data.cityName ?? 'Unknown city'}`}
              description={`Raised ${formatDate(data.createdAt, true)}${data.slaDueAt ? ` · SLA ${formatDate(data.slaDueAt, true)}` : ''}`}
              actions={
                <>
                  <RequestStatusBadge status={data.status} />
                  <UrgencyBadge urgency={data.urgency} />
                  {canCancel && (
                    <Button variant="outline" size="sm" onClick={() => setShowCancel((value) => !value)}>
                      Cancel request
                    </Button>
                  )}
                </>
              }
            />

            {actionError && (
              <Alert variant="destructive">
                <AlertDescription>{actionError}</AlertDescription>
              </Alert>
            )}

            {showCancel && (
              <Card className="border-destructive/30">
                <CardContent className="space-y-3 p-4">
                  <p className="text-sm font-medium">Cancel this request?</p>
                  <Textarea
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    placeholder="Reason (optional)"
                  />
                  <div className="flex gap-2">
                    <Button variant="destructive" size="sm" disabled={busy} onClick={() => void cancelRequest()}>
                      Confirm cancellation
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setShowCancel(false)}>Keep request</Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
              <div className="space-y-5">
                <Card>
                  <CardHeader><CardTitle className="text-base">Requirement</CardTitle></CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap items-center gap-4">
                      <BloodGroupBadge group={data.bloodGroup} className="h-12 min-w-12 text-lg" />
                      <div>
                        <p className="text-lg font-semibold">{titleCase(data.component)}</p>
                        <p className="text-sm text-muted-foreground">
                          {data.fulfilledUnits} of {data.unitsRequired} unit(s) fulfilled
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                      <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> {data.cityName}{data.pinCode ? ` – ${data.pinCode}` : ''}</p>
                      <p className="flex items-center gap-2"><Hospital className="h-4 w-4 text-primary" /> {data.hospital?.name ?? 'Direct / patient request'}</p>
                      <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /> Due {formatDate(data.slaDueAt, true)}</p>
                      <p className="flex items-center gap-2"><Siren className="h-4 w-4 text-primary" /> {titleCase(data.urgency)}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Patient information</CardTitle></CardHeader>
                  <CardContent>
                    {data.canViewPatientDetails ? (
                      <div className="grid gap-3 text-sm sm:grid-cols-2">
                        <div><p className="text-xs text-muted-foreground">Patient</p><p className="font-medium">{data.patientName}</p></div>
                        <div><p className="text-xs text-muted-foreground">Age / gender</p><p className="font-medium">{data.patientAge ?? '—'}</p></div>
                        <div><p className="text-xs text-muted-foreground">Contact</p><p className="font-medium">{data.contactPhone}</p></div>
                        <div className="sm:col-span-2"><p className="text-xs text-muted-foreground">Clinical notes</p><p className="font-medium">{data.clinicalNotes ?? '—'}</p></div>
                      </div>
                    ) : (
                      <div className="space-y-2 text-sm">
                        <p className="flex items-center gap-2 font-medium"><ShieldCheck className="h-4 w-4 text-teal-600" /> Patient details are protected</p>
                        <p className="text-muted-foreground">
                          Your role sees limited information. {data.patientName ? `Patient: ${data.patientName}. ` : ''}
                          {data.contactPhone ? `Contact: ${data.contactPhone}.` : ''} Full details are visible to the
                          requester, the treating hospital and platform administrators (audited).
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {pendingResponse && (
                  <Card className="border-primary/30">
                    <CardHeader>
                      <CardTitle className="text-base">Confirm availability for {pendingResponse.facilityName}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        Select the specific units you are reserving. Only eligible units are listed; the
                        server re-validates each unit transactionally.
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {eligibleUnits.length === 0 && (
                        <Alert variant="warning">
                          <AlertTriangle className="mb-1 inline h-4 w-4" />
                          <AlertDescription>
                            No eligible {titleCase(data.bloodGroup)} {titleCase(data.component)} units are currently available at this facility.
                            You can decline the request.
                          </AlertDescription>
                        </Alert>
                      )}
                      <div className="max-h-64 space-y-1.5 overflow-y-auto">
                        {eligibleUnits.map((unit) => (
                          <label key={unit.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm">
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-crimson-600"
                                checked={selectedUnits.includes(unit.id)}
                                onChange={(event) =>
                                  setSelectedUnits((prev) =>
                                    event.target.checked ? [...prev, unit.id] : prev.filter((value) => value !== unit.id),
                                  )
                                }
                              />
                              <span className="font-mono text-xs">{unit.uniqueUnitId}</span>
                            </span>
                            <span className="text-xs text-muted-foreground">Expires {formatDate(unit.expiryDate)}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button disabled={busy || selectedUnits.length === 0} onClick={() => void confirmAvailability()}>
                          <CheckCircle2 className="h-4 w-4" /> Reserve {selectedUnits.length || ''} unit(s)
                        </Button>
                        <Button variant="outline" onClick={() => setShowDecline((value) => !value)}>
                          <XCircle className="h-4 w-4" /> Cannot provide
                        </Button>
                      </div>
                      {showDecline && (
                        <div className="space-y-2 rounded-lg border p-3">
                          <Textarea value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} placeholder="Reason (visible to the requester summary)" />
                          <Button variant="destructive" size="sm" disabled={busy || declineReason.trim().length < 3} onClick={() => void decline()}>
                            Decline this request
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                <Card>
                  <CardHeader><CardTitle className="text-base">Timeline</CardTitle></CardHeader>
                  <CardContent>
                    {(data.events ?? []).length === 0 && <p className="text-sm text-muted-foreground">No events recorded.</p>}
                    <ol className="relative space-y-4 border-l pl-5">
                      {(data.events ?? []).map((event, index) => (
                        <li key={`${event.eventType}-${index}`} className="relative">
                          <span className="absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                          <p className="text-sm font-medium">{titleCase(event.eventType)}</p>
                          <p className="text-xs text-muted-foreground">
                            {event.fromStatus ? `${titleCase(event.fromStatus)} → ${titleCase(event.toStatus ?? '')}` : event.toStatus ? titleCase(event.toStatus) : ''}
                            {' · '}{formatDate(event.createdAt, true)}
                          </p>
                          {event.notes && <p className="mt-0.5 text-xs text-ink-500">{event.notes}</p>}
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-5">
                <Card>
                  <CardHeader><CardTitle className="text-base">Facility responses</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {data.responses.length === 0 && <p className="text-sm text-muted-foreground">No facilities notified yet.</p>}
                    {data.responses.map((response) => (
                      <div key={response.id} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium">{response.facilityName}</p>
                            {response.facilityPhone && (
                              <a href={`tel:${response.facilityPhone}`} className="mt-0.5 flex items-center gap-1 text-xs text-primary">
                                <Phone className="h-3 w-3" /> {response.facilityPhone}
                              </a>
                            )}
                          </div>
                          <Badge variant={response.status === 'RESERVED' ? 'success' : response.status === 'UNAVAILABLE' ? 'destructive' : 'secondary'}>
                            {titleCase(response.status)}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {response.unitsConfirmed > 0 ? `${response.unitsConfirmed} unit(s) confirmed` : 'Awaiting response'}
                          {response.respondedAt ? ` · ${timeAgo(response.respondedAt)}` : ''}
                        </p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="bg-sand-100">
                  <CardContent className="space-y-2 p-4 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1.5 font-medium text-foreground"><ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Safety notice</p>
                    <p>
                      Availability confirmation is not a compatibility determination. The hospital blood
                      bank performs grouping, cross-matching and transfusion decisions.
                    </p>
                    <Link href="/availability" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'bg-white')}>
                      Search other facilities
                    </Link>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
