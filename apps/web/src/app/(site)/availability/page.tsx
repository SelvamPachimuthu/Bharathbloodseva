import type { Metadata } from 'next';
import { AvailabilitySearch } from '@/components/domain/availability-search';
import { FreshnessList } from '@/components/domain/freshness-list';

export const metadata: Metadata = {
  title: 'Find blood availability',
  description: 'Search verified blood availability by city, PIN code, blood group and component.',
};

export default function AvailabilityPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  const initialBloodGroup =
    typeof searchParams.bloodGroup === 'string' ? searchParams.bloodGroup : '';
  return (
    <div className="container py-10 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Availability</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Find verified blood near you
        </h1>
        <p className="mt-3 text-ink-500">
          Search by city, district or six-digit PIN code. Counts include only units that are
          released, tested non-reactive, unexpired, unreserved and held at a verified blood bank.
        </p>
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <AvailabilitySearch initialBloodGroup={initialBloodGroup} />
        <div className="space-y-4">
          <FreshnessList />
          <div className="rounded-xl border bg-sand-100 p-5 text-sm leading-relaxed text-ink-500">
            <p className="font-medium text-foreground">Why do some blood banks not appear?</p>
            <p className="mt-1.5">
              Facilities appear in public availability after official verification. If a bank is
              missing, it may still be under review or may not have updated inventory recently.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
