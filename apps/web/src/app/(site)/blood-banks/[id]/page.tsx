'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Mail, MapPin, Phone, ShieldCheck, Siren } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { BloodGroupBadge } from '@/components/domain/blood-group-badge';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { useApi } from '@/hooks/use-api';
import { titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

interface BloodBankDetail {
  id: string;
  name: string;
  registrationNumber: string;
  cityId: string;
  pinCode: string;
  addressLine: string;
  phone: string;
  emergencyPhone?: string | null;
  email: string;
  website?: string | null;
  operatingHours?: string | null;
  services: string[];
  verificationStatus: string;
  dataFreshnessAt?: string | null;
  freshnessStatus?: string;
  latitude?: string | null;
  longitude?: string | null;
  city: { name: string; district: { name: string; state: { name: string } } };
}

interface FacilityAvailability {
  facilityId: string;
  bloodGroup: string;
  component: string;
  availableUnits: number;
  nearestExpiry: string | null;
  freshnessStatus: string;
  dataFreshnessAt: string | null;
}

export default function BloodBankDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data: bank, loading, error } = useApi<BloodBankDetail>(id ? `/blood-banks/${id}` : null, { auth: false });
  const { data: availability } = useApi<FacilityAvailability[]>(
    bank ? `/availability/facilities?cityId=${bank.cityId}` : null,
    { auth: false },
  );

  const mine = (availability ?? []).filter((row) => row.facilityId === id);

  if (loading) {
    return (
      <div className="container space-y-4 py-10">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !bank) {
    return (
      <div className="container py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Blood bank not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error ?? 'This facility is not available in the public directory.'}</p>
        <Link href="/blood-banks" className={cn(buttonVariants({ variant: 'outline' }), 'mt-5')}>
          <ArrowLeft className="h-4 w-4" /> Back to directory
        </Link>
      </div>
    );
  }

  const directions = bank.latitude && bank.longitude
    ? `https://www.google.com/maps/search/?api=1&query=${bank.latitude},${bank.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${bank.addressLine}, ${bank.city.name}`)}`;

  return (
    <div className="container py-10 lg:py-14">
      <Link href="/blood-banks" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Blood bank directory
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="font-display text-3xl font-semibold tracking-tight">{bank.name}</h1>
                    <Badge variant="success"><ShieldCheck className="mr-1 h-3 w-3" /> Verified</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Reg. {bank.registrationNumber} · {bank.city.district.name}, {bank.city.district.state.name}
                  </p>
                </div>
                <FreshnessBadge status={bank.freshnessStatus ?? 'UNKNOWN'} updatedAt={bank.dataFreshnessAt} />
              </div>

              <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {bank.addressLine}, {bank.city.name} – {bank.pinCode}</p>
                <a href={`tel:${bank.phone}`} className="flex items-center gap-2 text-primary hover:underline"><Phone className="h-4 w-4" /> {bank.phone}</a>
                {bank.emergencyPhone && (
                  <a href={`tel:${bank.emergencyPhone}`} className="flex items-center gap-2 font-medium text-primary hover:underline"><Siren className="h-4 w-4" /> {bank.emergencyPhone}</a>
                )}
                <a href={`mailto:${bank.email}`} className="flex items-center gap-2 hover:text-primary"><Mail className="h-4 w-4" /> {bank.email}</a>
                {bank.operatingHours && <p className="flex items-center gap-2"><Clock className="h-4 w-4" /> {bank.operatingHours}</p>}
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <a href={directions} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}>
                  <MapPin className="h-4 w-4" /> Get directions
                </a>
                <a href={`tel:${bank.emergencyPhone ?? bank.phone}`} className={buttonVariants()}>
                  <Phone className="h-4 w-4" /> Call blood bank
                </a>
                <Link href="/emergency" className={buttonVariants({ variant: 'secondary' })}>
                  <Siren className="h-4 w-4" /> Emergency request
                </Link>
              </div>

              {bank.services.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {bank.services.map((service) => (
                    <span key={service} className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                      {titleCase(service)}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verified availability</CardTitle>
            </CardHeader>
            <CardContent>
              {mine.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No eligible units are currently listed as available at this facility. Call the
                  blood bank to confirm, or check other verified banks in {bank.city.name}.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {mine.map((row) => (
                    <div key={`${row.bloodGroup}-${row.component}`} className="flex items-center justify-between rounded-lg border p-3">
                      <div className="flex items-center gap-2.5">
                        <BloodGroupBadge group={row.bloodGroup} />
                        <span className="text-sm">{titleCase(row.component)}</span>
                      </div>
                      <span className="text-lg font-semibold tabular-nums text-teal-600">{row.availableUnits}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Availability excludes reserved, issued, expired, untested or unreleased units. Final
                group confirmation and cross-matching happen at the hospital.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="bg-crimson-50">
            <CardContent className="p-5 text-sm">
              <p className="font-semibold text-crimson-900">Need a specific component?</p>
              <p className="mt-1 text-ink-500">
                Ask for packed red cells, plasma, platelets or whole blood by component – availability differs.
              </p>
              <Link href="/availability" className={cn(buttonVariants({ variant: 'outline' }), 'mt-3 w-full bg-white')}>
                Search by component
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 text-sm">
              <p className="font-semibold">Data freshness</p>
              <p className="mt-1 text-muted-foreground">
                This facility last updated its inventory{' '}
                {bank.dataFreshnessAt ? new Date(bank.dataFreshnessAt).toLocaleString('en-IN') : 'never'}.
                Always call ahead in an emergency.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
