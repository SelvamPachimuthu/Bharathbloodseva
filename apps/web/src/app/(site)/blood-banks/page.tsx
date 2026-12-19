import type { Metadata } from 'next';
import { FacilityDirectory } from '@/components/domain/facility-directory';

export const metadata: Metadata = {
  title: 'Blood bank directory',
  description: 'Find verified blood banks by city and PIN code.',
};

export default function BloodBanksPage() {
  return (
    <div className="container py-10 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Directory</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Verified blood banks</h1>
        <p className="mt-3 text-ink-500">
          Public directory of blood banks whose registration and licence details have been reviewed.
          Open a facility to see its blood group availability and data freshness.
        </p>
      </div>
      <div className="mt-8">
        <FacilityDirectory kind="blood-bank" />
      </div>
    </div>
  );
}
