'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Building2, HeartPulse, MapPin, Phone, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { useApi } from '@/hooks/use-api';
import { toQuery } from '@/lib/api';
import { titleCase } from '@/lib/format';

interface Facility {
  id: string;
  name: string;
  slug: string;
  cityId: string;
  pinCode: string;
  addressLine: string;
  phone: string;
  emergencyPhone?: string | null;
  email: string;
  verificationStatus: string;
  services?: string[];
  latitude?: string | null;
  longitude?: string | null;
  hasBloodStorage?: boolean;
  type?: string;
  dataFreshnessAt?: string | null;
  freshnessStatus?: string;
  city: { name: string; district: { name: string; state: { name: string } } };
}

interface City {
  id: string;
  name: string;
  district: { name: string; state: { name: string } };
}

export function FacilityDirectory({ kind }: { kind: 'blood-bank' | 'hospital' }) {
  const [cityId, setCityId] = useState('');
  const [term, setTerm] = useState('');
  const [appliedTerm, setAppliedTerm] = useState('');

  const { data: cities } = useApi<City[]>('/regions/cities', { auth: false });
  const path = `/${kind === 'blood-bank' ? 'blood-banks' : 'hospitals'}${toQuery({
    cityId,
    q: appliedTerm,
    pageSize: 50,
  })}`;
  const { data, loading, error } = useApi<{ items: Facility[]; total: number }>(path, { auth: false });

  const isBank = kind === 'blood-bank';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-soft sm:flex-row">
        <div className="flex flex-1 items-center gap-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && setAppliedTerm(term)}
            placeholder={`Search ${isBank ? 'blood banks' : 'hospitals'} by name`}
            className="border-0 shadow-none focus-visible:ring-0"
          />
        </div>
        <Select value={cityId} onChange={(event) => setCityId(event.target.value)} className="sm:w-60">
          <option value="">All cities</option>
          {(cities ?? []).map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}, {city.district.state.name}
            </option>
          ))}
        </Select>
      </div>

      {error && <p className="text-sm text-destructive">Could not load directory: {error}</p>}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-44 rounded-xl" />
          ))}
        </div>
      )}

      {!loading && !error && (data?.items.length ?? 0) === 0 && (
        <div className="rounded-xl border bg-card p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No verified {isBank ? 'blood banks' : 'hospitals'} found</p>
          <p className="mt-1 text-sm text-muted-foreground">Try a different city or search term.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data?.items ?? []).map((facility) => (
          <Card key={facility.id} className="flex flex-col transition-shadow hover:shadow-md">
            <CardContent className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-crimson-50 text-primary">
                  {isBank ? <Building2 className="h-5 w-5" /> : <HeartPulse className="h-5 w-5" />}
                </span>
                <Badge variant="success">
                  <ShieldCheck className="mr-1 h-3 w-3" /> Verified
                </Badge>
              </div>
              <h3 className="mt-3 font-semibold leading-snug">
                {isBank ? (
                  <Link href={`/blood-banks/${facility.id}`} className="hover:text-primary">
                    {facility.name}
                  </Link>
                ) : (
                  facility.name
                )}
              </h3>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {facility.addressLine}, {facility.city.name} – {facility.pinCode}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {facility.city.district.name}, {facility.city.district.state.name}
              </p>

              {isBank && (facility.services?.length ?? 0) > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {facility.services!.slice(0, 3).map((service) => (
                    <span key={service} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {titleCase(service)}
                    </span>
                  ))}
                  {facility.services!.length > 3 && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      +{facility.services!.length - 3}
                    </span>
                  )}
                </div>
              )}
              {!isBank && facility.type && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {titleCase(facility.type)} hospital{facility.hasBloodStorage ? ' · Blood storage' : ''}
                </p>
              )}

              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                <a href={`tel:${facility.phone}`} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                  <Phone className="h-3.5 w-3.5" /> {facility.phone}
                </a>
                {isBank && (
                  <FreshnessBadge status={facility.freshnessStatus ?? 'UNKNOWN'} updatedAt={facility.dataFreshnessAt} />
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {data && data.total > data.items.length && (
        <p className="text-center text-xs text-muted-foreground">
          Showing {data.items.length} of {data.total} facilities. Narrow by city to see more.
        </p>
      )}
    </div>
  );
}
