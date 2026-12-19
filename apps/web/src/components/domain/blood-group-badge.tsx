import { cn } from '@/lib/utils';

const GROUP_STYLES: Record<string, string> = {
  O_NEGATIVE: 'bg-crimson-600 text-white',
  O_POSITIVE: 'bg-crimson-500 text-white',
  A_NEGATIVE: 'bg-crimson-50 text-crimson-700 ring-1 ring-crimson-200',
  A_POSITIVE: 'bg-crimson-50 text-crimson-700 ring-1 ring-crimson-200',
  B_NEGATIVE: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
  B_POSITIVE: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
  AB_NEGATIVE: 'bg-sand-200 text-ink-700',
  AB_POSITIVE: 'bg-sand-200 text-ink-700',
};

const LABELS: Record<string, string> = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A−',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B−',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB−',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O−',
};

export function BloodGroupBadge({ group, className }: { group: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-bold tabular-nums',
        GROUP_STYLES[group] ?? 'bg-muted text-foreground',
        className,
      )}
    >
      {LABELS[group] ?? group}
    </span>
  );
}
