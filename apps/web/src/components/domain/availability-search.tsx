'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Droplets, MapPin, Search, ShieldCheck } from 'lucide-react';
import { BLOOD_COMPONENTS, BLOOD_COMPONENT_LABELS, BLOOD_GROUPS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { useApi } from '@/hooks/use-api';
import { toQuery } from '@/lib/api';
import { titleCase } from '@/lib/format';

interface AvailabilityBucket {
  cityId: string;
  cityName: string;
  bloodGroup: string;
  component: string;
  availableUnits: number;
  facilityCount: number;
  nearestExpiry: string | null;
  dataFreshnessAt: string | null;
  freshnessStatus: string;
}

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

interface PinLocation {
  code: string;
  city: { id: string; name: string; district: { name: string; state: { name: string } } };
}

export function AvailabilitySearch({
  compact = false,
  initialBloodGroup = '',
}: {
  compact?: boolean;
  initialBloodGroup?: string;
}) {
  const [bloodGroup, setBloodGroup] = useState(initialBloodGroup);
  const [component, setComponent] = useState('');
  const [cityId, setCityId] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [applied, setApplied] = useState({
    bloodGroup: initialBloodGroup,
    component: '',
    cityId: '',
    pinCode: '',
  });

  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const pinLookup = useApi<PinLocation>(pinCode.length === 6 ? `/regions/pin-codes/${pinCode}` : null, {
    auth: false,
  });

  const availabilityPath = useMemo(
    () =>
      `/availability${toQuery({
        cityId: applied.cityId,
        bloodGroup: applied.bloodGroup,
        component: applied.component,
        pinCode: applied.pinCode,
      })}`,
    [applied],
  );
  const { data, loading, error } = useApi<AvailabilityBucket[]>(availabilityPath, { auth: false });

  const grouped = useMemo(() => {
    const map = new Map<string, AvailabilityBucket[]>();
    for (const bucket of data ?? []) {
      const list = map.get(bucket.cityName) ?? [];
      list.push(bucket);
      map.set(bucket.cityName, list);
    }
    return Array.from(map.entries());
  }, [data]);

  const apply = () => {
    if (pinCode && pinCode.length !== 6) return;
    setApplied({ bloodGroup, component, cityId, pinCode });
  };

  const reset = () => {
    setBloodGroup('');
    setComponent('');
    setCityId('');
    setPinCode('');
    setApplied({ bloodGroup: '', component: '', cityId: '', pinCode: '' });
  };

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="border-b bg-sand-50 px-5 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Search className="h-4 w-4 text-primary" />
            Search verified blood availability
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Only released, tested, unexpired and unreserved units at verified facilities are counted.
          </p>
        </div>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Blood group</label>
            <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              <option value="">All groups</option>
              {BLOOD_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {BLOOD_GROUP_LABELS[group]}
                </option>
              ))}
            </Select>
          </div>
          <div className="lg:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">Component</label>
            <Select value={component} onChange={(e) => setComponent(e.target.value)}>
              <option value="">All components</option>
              {BLOOD_COMPONENTS.map((item) => (
                <option key={item} value={item}>
                  {BLOOD_COMPONENT_LABELS[item]}
                </option>
              ))}
            </Select>
          </div>
          <div className="lg:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">City</label>
            <Select value={cityId} onChange={(e) => setCityId(e.target.value)}>
              <option value="">All cities</option>
              {(cities ?? []).map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}, {city.district.state.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="lg:col-span-1">
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
              PIN code <span className="font-normal">(optional)</span>
            </label>
            <Input
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              placeholder="600001"
            />
            {pinCode.length === 6 && pinLookup.data && (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-teal-600">
                <MapPin className="h-3 w-3" /> {pinLookup.data.city.name}, {pinLookup.data.city.district.name}
              </p>
            )}
          </div>
          <div className="flex items-end gap-2">
            <Button className="flex-1" onClick={apply}>
              Search
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card>
          <CardContent className="p-5 text-sm text-destructive">
            Could not load availability: {error}. Is the API running?
          </CardContent>
        </Card>
      )}

      {loading && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!loading && !error && (data?.length ?? 0) === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <Droplets className="h-8 w-8 text-muted-foreground" />
            <p className="font-medium">No verified availability matches</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Try a different city or blood group. Availability counts only fully released, tested,
              unexpired and unreserved units at verified blood banks.
            </p>
            <Button variant="outline" className="mt-2" onClick={reset}>
              Clear filters
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && grouped.length > 0 && (
        <div className={compact ? 'space-y-4' : 'space-y-8'}>
          {grouped.slice(0, compact ? 3 : undefined).map(([cityName, buckets]) => (
            <section key={cityName}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <MapPin className="h-4 w-4 text-primary" /> {cityName}
                  <Badge variant="muted">{buckets.length} listings</Badge>
                </h3>
                <Link
                  href={`/blood-banks?city=${buckets[0]?.cityId ?? ''}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  View blood banks
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {buckets.map((bucket) => (
                  <Card key={`${bucket.cityId}-${bucket.bloodGroup}-${bucket.component}`}>
                    <CardContent className="flex items-start justify-between gap-3 p-4">
                      <div className="flex items-center gap-3">
                        <BloodGroupBadge group={bucket.bloodGroup} />
                        <div>
                          <p className="text-sm font-semibold">{titleCase(bucket.component)}</p>
                          <p className="text-xs text-muted-foreground">
                            {bucket.facilityCount} blood bank{bucket.facilityCount === 1 ? '' : 's'}
                          </p>
                          <div className="mt-1.5">
                            <FreshnessBadge status={bucket.freshnessStatus} updatedAt={bucket.dataFreshnessAt} />
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-semibold tabular-nums text-teal-600">{bucket.availableUnits}</p>
                        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">units</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
          {compact && grouped.length > 3 && (
            <Link href="/availability" className="inline-flex text-sm font-medium text-primary hover:underline">
              See all {grouped.length} cities →
            </Link>
          )}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
        Counts reflect verified facility inventory only. Final blood group confirmation and
        cross-matching are performed by the hospital blood bank before transfusion.
      </p>
    </div>
  );
}
