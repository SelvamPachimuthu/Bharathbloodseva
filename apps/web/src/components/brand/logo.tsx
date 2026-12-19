import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={cn('group flex items-center gap-2.5', className)} aria-label="RaktaSetu home">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:-rotate-3">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M12 3.5c3.2 4 6 7.1 6 10.3a6 6 0 1 1-12 0c0-3.2 2.8-6.3 6-10.3Z"
            fill="currentColor"
            opacity=".95"
          />
          <path d="M7.5 13.5h9M9.5 15.5h5" stroke="white" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[1.35rem] font-semibold leading-none tracking-tight">
          Rakta<span className="text-primary">Setu</span>
        </span>
      )}
    </Link>
  );
}
