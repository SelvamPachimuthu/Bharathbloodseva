import type { Metadata } from 'next';
import { FacilityDirectory } from '@/components/domain/facility-directory';

export const metadata: Metadata = {
  title: 'Hospital directory',
  description: 'Find verified hospitals by city.',
};

export default function HospitalsPage() {
  return (
    <div className="container py-10 lg:py-14">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Directory</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Verified hospitals</h1>
        <p className="mt-3 text-ink-500">
          Hospitals registered on RaktaSetu. Hospitals with blood storage can receive issued units
          and track their stock; all can raise and track blood requirements.
        </p>
      </div>
      <div className="mt-8">
        <FacilityDirectory kind="hospital" />
      </div>
    </div>
  );
}
