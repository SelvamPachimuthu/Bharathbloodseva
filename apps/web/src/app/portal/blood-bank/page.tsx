'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Droplets,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { BLOOD_COMPONENTS, BLOOD_COMPONENT_LABELS, BLOOD_GROUPS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { StatCard } from '@/components/domain/stat-card';
import { DataState, PageHeader } from '@/components/portal/page-shell';
import { useApi } from '@/hooks/use-api';
import { primaryFacility, useSession } from '@/hooks/use-session';
import { apiFetch } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';

interface BloodBank {
  id: string;
  name: string;
  registrationNumber: string;
  cityId: string;
  phone: string;
  emergencyPhone: string | null;
  website?: string | null;
  operatingHours?: string | null;
  verificationStatus: string;
  dataFreshnessAt: string | null;
  freshnessStatus: string;
  city: { name: string };
}

interface UnitRow {
  id: string;
  uniqueUnitId: string;
  bloodGroup: string;
  component: string;
  collectionDate: string;
  expiryDate: string;
  status: string;
  testingStatus: string;
  releaseStatus: string;
  isEligible: boolean;
  storageLocation: string | null;
  reservations: Array<{ id: string; expiresAt: string }>;
}

interface ReservationRow {
  id: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  unit: { uniqueUnitId: string; bloodGroup: string; component: string };
  emergencyRequest: { requestNumber: string; urgency: string; status: string } | null;
  reservedBy: { fullName: string } | null;
}

interface Threshold {
  id: string;
  bloodGroup: string;
  component: string;
  minimumUnits: number;
}

interface Paginated<T> {
  items: T[];
  total: number;
}

type UnitAction = { type: 'test' | 'discard' | 'release'; unit: UnitRow } | null;

export default function BloodBankPortalPage() {
  const { session } = useSession();
  const facility = primaryFacility(session?.memberships, 'blood-bank');
  const facilityId = facility?.facilityId ?? null;

  const bank = useApi<BloodBank>(facilityId ? `/blood-banks/${facilityId}` : null);
  const units = useApi<Paginated<UnitRow>>(
    facilityId ? `/inventory/units?facilityId=${facilityId}&pageSize=50` : null,
  );
  const available = useApi<Paginated<UnitRow>>(
    facilityId ? `/inventory/units?facilityId=${facilityId}&status=AVAILABLE&pageSize=1` : null,
  );
  const reserved = useApi<Paginated<UnitRow>>(
    facilityId ? `/inventory/units?facilityId=${facilityId}&status=RESERVED&pageSize=1` : null,
  );
  const expiring = useApi<Paginated<UnitRow>>(
    facilityId ? `/inventory/units?facilityId=${facilityId}&expiringInDays=7&pageSize=5` : null,
  );
  const reservations = useApi<Paginated<ReservationRow>>(
    facilityId ? `/inventory/reservations?facilityId=${facilityId}&pageSize=25` : null,
  );
  const thresholds = useApi<Threshold[]>(
    facilityId ? `/inventory/facilities/${facilityId}/thresholds` : null,
  );

  const [unitForm, setUnitForm] = useState({
    bloodGroup: 'O_POSITIVE',
    component: 'PACKED_RED_CELLS',
    collectionDate: new Date().toISOString().slice(0, 10),
    storageLocation: '',
  });
  const [thresholdForm, setThresholdForm] = useState({ bloodGroup: 'O_NEGATIVE', component: 'PACKED_RED_CELLS', minimumUnits: '5' });
  const [action, setAction] = useState<UnitAction>(null);
  const [testResult, setTestResult] = useState('TESTED_NON_REACTIVE');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [profileForm, setProfileForm] = useState({ phone: '', emergencyPhone: '', operatingHours: '', website: '' });

  useEffect(() => {
    if (bank.data) {
      setProfileForm({
        phone: bank.data.phone,
        emergencyPhone: bank.data.emergencyPhone ?? '',
        operatingHours: bank.data.operatingHours ?? '',
        website: bank.data.website ?? '',
      });
    }
  }, [bank.data]);

  const refreshAll = () => {
    bank.reload();
    units.reload();
    available.reload();
    reserved.reload();
    expiring.reload();
    reservations.reload();
    thresholds.reload();
  };

  const registerUnit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!facilityId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/inventory/facilities/${facilityId}/units`, {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: unitForm.bloodGroup,
          component: unitForm.component,
          collectionDate: new Date(unitForm.collectionDate).toISOString(),
          storageLocation: unitForm.storageLocation || undefined,
        }),
      });
      setMessage({ tone: 'success', text: 'Unit registered in quarantine. Test and release it before it can be reserved.' });
      refreshAll();
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const runUnitAction = async () => {
    if (!action) return;
    setBusy(true);
    setMessage(null);
    try {
      if (action.type === 'test') {
        await apiFetch(`/inventory/units/${action.unit.id}/test`, {
          method: 'POST',
          body: JSON.stringify({ result: testResult, notes: reason || undefined }),
        });
      } else if (action.type === 'release') {
        await apiFetch(`/inventory/units/${action.unit.id}/release`, { method: 'POST', body: JSON.stringify({}) });
      } else {
        await apiFetch(`/inventory/units/${action.unit.id}/discard`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      }
      setMessage({ tone: 'success', text: `Unit ${action.unit.uniqueUnitId}: ${action.type} recorded.` });
      setAction(null);
      setReason('');
      refreshAll();
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const cancelReservation = async (id: string) => {
    setBusy(true);
    try {
      await apiFetch(`/inventory/reservations/${id}/cancel`, { method: 'POST' });
      refreshAll();
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const saveThreshold = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!facilityId) return;
    setBusy(true);
    try {
      await apiFetch(`/inventory/facilities/${facilityId}/thresholds`, {
        method: 'PUT',
        body: JSON.stringify({ ...thresholdForm, minimumUnits: Number(thresholdForm.minimumUnits) }),
      });
      thresholds.reload();
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = async () => {
    if (!facilityId) return;
    try {
      const report = await apiFetch<Record<string, unknown>>(`/inventory/facilities/${facilityId}/report`);
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `raktasetu-inventory-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!facilityId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/blood-banks/${facilityId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          phone: profileForm.phone,
          emergencyPhone: profileForm.emergencyPhone || undefined,
          operatingHours: profileForm.operatingHours || undefined,
          website: profileForm.website || undefined,
        }),
      });
      bank.reload();
      setMessage({ tone: 'success', text: 'Facility profile updated.' });
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, number>();
    for (const unit of units.data?.items ?? []) {
      if (!unit.isEligible) continue;
      const key = `${unit.bloodGroup}-${unit.component}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [units.data]);

  if (!facilityId) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="Blood bank" title="Blood bank portal" />
        <Card>
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <Building2 className="h-6 w-6 text-primary" />
            <p className="font-medium">No blood bank membership on this account</p>
            <p className="max-w-lg text-sm text-muted-foreground">
              Ask your blood bank owner to invite you, or register a facility from the public site.
              Platform administrators can see all facilities from the Super Admin workspace.
            </p>
            <Link href="/blood-banks" className="text-sm font-medium text-primary hover:underline">
              Browse registered blood banks →
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={bank.data?.verificationStatus === 'VERIFIED' ? 'Verified blood bank' : titleCase(bank.data?.verificationStatus)}
        title={bank.data?.name ?? 'Blood bank dashboard'}
        description={bank.data ? `${bank.data.registrationNumber} · ${bank.data.city.name}` : undefined}
        actions={
          <>
            {bank.data && <FreshnessBadge status={bank.data.freshnessStatus} updatedAt={bank.data.dataFreshnessAt} />}
            <Button variant="outline" size="sm" onClick={() => void downloadReport()} disabled={!facilityId}>
              <Download className="h-3.5 w-3.5" /> Report
            </Button>
            <Button variant="outline" size="sm" onClick={refreshAll} disabled={busy}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Link href="/portal/blood-bank/requests" className="text-sm font-medium text-primary hover:underline">
              Emergency requests →
            </Link>
          </>
        }
      />

      {bank.data && bank.data.verificationStatus !== 'VERIFIED' && (
        <Alert variant="warning">
          <AlertTriangle className="mb-1 inline h-4 w-4" />
          <AlertDescription>
            This facility is <strong>{titleCase(bank.data.verificationStatus)}</strong>. Its inventory is not shown in
            public availability until a platform administrator verifies it. You can still manage units and requests.
          </AlertDescription>
        </Alert>
      )}

      {message && (
        <Alert variant={message.tone === 'success' ? 'success' : 'destructive'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available units" value={available.data?.total ?? '—'} hint="Eligible for public availability" icon={<Droplets className="h-5 w-5" />} tone="accent" />
        <StatCard label="Reserved" value={reserved.data?.total ?? '—'} hint="Held for requests" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Expiring ≤ 7 days" value={expiring.data?.total ?? '—'} hint="Prioritize these units" icon={<AlertTriangle className="h-5 w-5" />} tone="warning" />
        <StatCard label="Active reservations" value={(reservations.data?.items ?? []).filter((r) => r.status === 'ACTIVE').length} hint="Confirm or cancel" icon={<Boxes className="h-5 w-5" />} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Inventory units</CardTitle>
              <span className="text-xs text-muted-foreground">{units.data?.total ?? 0} total</span>
            </CardHeader>
            <CardContent className="p-0">
              <DataState
                loading={units.loading}
                error={units.error}
                isEmpty={(units.data?.items.length ?? 0) === 0}
                emptyTitle="No units registered"
                emptyDescription="Register a unit below, then test and release it."
              >
                <div className="max-h-[520px] overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Unit</TableHead>
                        <TableHead>Group</TableHead>
                        <TableHead>Component</TableHead>
                        <TableHead>Expiry</TableHead>
                        <TableHead>State</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(units.data?.items ?? []).map((unit) => (
                        <TableRow key={unit.id}>
                          <TableCell className="font-mono text-[11px]">
                            {unit.uniqueUnitId}
                            <p className="font-sans text-[10px] text-muted-foreground">{unit.storageLocation ?? '—'}</p>
                          </TableCell>
                          <TableCell><BloodGroupBadge group={unit.bloodGroup} /></TableCell>
                          <TableCell className="text-xs">{titleCase(unit.component)}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatDate(unit.expiryDate)}
                            {new Date(unit.expiryDate).getTime() < Date.now() + 7 * 86400_000 && (
                              <p className="text-[10px] text-amber-600">expiring soon</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <Badge variant={unit.status === 'AVAILABLE' ? 'success' : unit.status === 'RESERVED' ? 'warning' : unit.status === 'ISSUED' ? 'secondary' : 'muted'}>
                                {titleCase(unit.status)}
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">
                                {titleCase(unit.testingStatus)} · {titleCase(unit.releaseStatus)}
                              </span>
                              {unit.reservations[0] && (
                                <span className="text-[10px] text-amber-600">Reserved until {formatDate(unit.reservations[0].expiresAt, true)}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {unit.testingStatus === 'PENDING' && (
                                <Button size="sm" variant="outline" onClick={() => { setAction({ type: 'test', unit }); setTestResult('TESTED_NON_REACTIVE'); }}>
                                  Test
                                </Button>
                              )}
                              {unit.testingStatus === 'TESTED_NON_REACTIVE' && unit.releaseStatus !== 'RELEASED' && (
                                <Button size="sm" variant="outline" onClick={() => setAction({ type: 'release', unit })}>
                                  Release
                                </Button>
                              )}
                              {!['ISSUED', 'DISCARDED'].includes(unit.status) && (
                                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => { setAction({ type: 'discard', unit }); setReason(''); }} aria-label="Discard unit">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </DataState>
            </CardContent>
          </Card>

          {action && (
            <Card className="border-primary/40">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">
                  {titleCase(action.type)} unit · <span className="font-mono text-sm">{action.unit.uniqueUnitId}</span>
                </CardTitle>
                <button onClick={() => setAction(null)} aria-label="Close"><X className="h-4 w-4" /></button>
              </CardHeader>
              <CardContent className="space-y-3">
                {action.type === 'test' && (
                  <div>
                    <Label>Testing result</Label>
                    <Select value={testResult} onChange={(event) => setTestResult(event.target.value)}>
                      <option value="TESTED_NON_REACTIVE">Non-reactive</option>
                      <option value="TESTED_REACTIVE">Reactive – quarantine</option>
                      <option value="INCONCLUSIVE">Inconclusive</option>
                      <option value="QUARANTINED">Quarantine</option>
                    </Select>
                  </div>
                )}
                {action.type === 'discard' && (
                  <div>
                    <Label>Reason for discarding *</Label>
                    <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Expired, damaged, reactive…" />
                  </div>
                )}
                {action.type === 'test' && (
                  <div>
                    <Label>Notes</Label>
                    <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Optional" />
                  </div>
                )}
                {action.type === 'release' && (
                  <p className="text-sm text-muted-foreground">
                    Releasing makes this non-reactive unit eligible for reservation once it is unexpired and unreserved.
                  </p>
                )}
                <div className="flex gap-2">
                  <Button size="sm" variant={action.type === 'discard' ? 'destructive' : 'default'} disabled={busy || (action.type === 'discard' && reason.trim().length < 3)} onClick={() => void runUnitAction()}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm {action.type}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAction(null)}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="text-base">Reservations</CardTitle></CardHeader>
            <CardContent className="p-0">
              <DataState
                loading={reservations.loading}
                error={reservations.error}
                isEmpty={(reservations.data?.items.length ?? 0) === 0}
                emptyTitle="No reservations"
                loadingRows={3}
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Unit</TableHead>
                      <TableHead>For</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Hold expires</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(reservations.data?.items ?? []).map((reservation) => (
                      <TableRow key={reservation.id}>
                        <TableCell>
                          <p className="font-mono text-[11px]">{reservation.unit.uniqueUnitId}</p>
                          <p className="text-[10px] text-muted-foreground">{titleCase(reservation.unit.component)}</p>
                        </TableCell>
                        <TableCell className="text-xs">
                          {reservation.emergencyRequest ? reservation.emergencyRequest.requestNumber : 'Hospital / direct'}
                          {reservation.reservedBy && <p className="text-[10px] text-muted-foreground">by {reservation.reservedBy.fullName}</p>}
                        </TableCell>
                        <TableCell><Badge variant={reservation.status === 'ACTIVE' ? 'warning' : reservation.status === 'FULFILLED' ? 'success' : 'muted'}>{titleCase(reservation.status)}</Badge></TableCell>
                        <TableCell className="text-xs">{reservation.status === 'ACTIVE' ? formatDate(reservation.expiresAt, true) : '—'}</TableCell>
                        <TableCell className="text-right">
                          {reservation.status === 'ACTIVE' && (
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void cancelReservation(reservation.id)}>
                              Cancel
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </DataState>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Plus className="h-4 w-4 text-primary" /> Register blood unit</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={registerUnit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Blood group</Label>
                    <Select value={unitForm.bloodGroup} onChange={(event) => setUnitForm((prev) => ({ ...prev, bloodGroup: event.target.value }))}>
                      {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{BLOOD_GROUP_LABELS[group]}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label>Component</Label>
                    <Select value={unitForm.component} onChange={(event) => setUnitForm((prev) => ({ ...prev, component: event.target.value }))}>
                      {BLOOD_COMPONENTS.map((component) => <option key={component} value={component}>{BLOOD_COMPONENT_LABELS[component]}</option>)}
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Collection date</Label>
                  <Input type="date" value={unitForm.collectionDate} onChange={(event) => setUnitForm((prev) => ({ ...prev, collectionDate: event.target.value }))} required />
                  <p className="mt-1 text-[11px] text-muted-foreground">Expiry is derived from the component shelf life and can be adjusted by staff later.</p>
                </div>
                <div>
                  <Label>Storage location</Label>
                  <Input value={unitForm.storageLocation} onChange={(event) => setUnitForm((prev) => ({ ...prev, storageLocation: event.target.value }))} placeholder="Fridge / rack / box" />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  <Plus className="h-4 w-4" /> Register unit
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Eligible now by group</CardTitle></CardHeader>
            <CardContent>
              {grouped.length === 0 && <p className="text-sm text-muted-foreground">No eligible units in the current page.</p>}
              <div className="space-y-1.5">
                {grouped.map(([key, count]) => {
                  const separator = key.lastIndexOf('-');
                  const group = key.slice(0, separator);
                  const component = key.slice(separator + 1);
                  return (
                    <div key={key} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <BloodGroupBadge group={group} />
                        <span className="text-xs text-muted-foreground">{titleCase(component)}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-teal-600">{count}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Facility profile</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={saveProfile} className="space-y-2">
                <Input
                  value={profileForm.phone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder="Phone"
                  aria-label="Facility phone"
                />
                <Input
                  value={profileForm.emergencyPhone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyPhone: event.target.value }))}
                  placeholder="Emergency phone"
                  aria-label="Emergency phone"
                />
                <Input
                  value={profileForm.operatingHours}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, operatingHours: event.target.value }))}
                  placeholder="Operating hours (e.g. 24x7)"
                  aria-label="Operating hours"
                />
                <Input
                  value={profileForm.website}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, website: event.target.value }))}
                  placeholder="Website"
                  aria-label="Website"
                />
                <Button type="submit" variant="outline" className="w-full" disabled={busy}>
                  Save profile
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" /> Low-stock thresholds</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(thresholds.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">No thresholds configured.</p>}
              <div className="space-y-1.5">
                {(thresholds.data ?? []).map((threshold) => (
                  <div key={threshold.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <BloodGroupBadge group={threshold.bloodGroup} />
                      <span className="text-xs text-muted-foreground">{titleCase(threshold.component)}</span>
                    </span>
                    <span className="text-xs">min <strong>{threshold.minimumUnits}</strong></span>
                  </div>
                ))}
              </div>
              <form onSubmit={saveThreshold} className="space-y-2 border-t pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <Select value={thresholdForm.bloodGroup} onChange={(event) => setThresholdForm((prev) => ({ ...prev, bloodGroup: event.target.value }))}>
                    {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{BLOOD_GROUP_LABELS[group]}</option>)}
                  </Select>
                  <Select value={thresholdForm.component} onChange={(event) => setThresholdForm((prev) => ({ ...prev, component: event.target.value }))}>
                    {BLOOD_COMPONENTS.map((component) => <option key={component} value={component}>{BLOOD_COMPONENT_LABELS[component]}</option>)}
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Input type="number" min={0} value={thresholdForm.minimumUnits} onChange={(event) => setThresholdForm((prev) => ({ ...prev, minimumUnits: event.target.value }))} aria-label="Minimum units" />
                  <Button type="submit" variant="outline" disabled={busy}>Save</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-amber-50">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Clock className="h-4 w-4 text-amber-600" /> Expiring soon</CardTitle></CardHeader>
            <CardContent className="space-y-1.5">
              {(expiring.data?.items ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nothing expires in the next 7 days.</p>}
              {(expiring.data?.items ?? []).map((unit) => (
                <div key={unit.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><BloodGroupBadge group={unit.bloodGroup} /><span className="font-mono text-[11px]">{unit.uniqueUnitId}</span></span>
                  <span className="text-xs text-amber-600">{formatDate(unit.expiryDate)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
