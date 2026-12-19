import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: 'default' | 'primary' | 'accent' | 'warning';
  className?: string;
}) {
  const toneClass = {
    default: 'bg-card',
    primary: 'bg-crimson-50 border-crimson-100',
    accent: 'bg-teal-50 border-teal-100',
    warning: 'bg-amber-50 border-amber-500/20',
  }[tone];

  return (
    <Card className={cn(toneClass, className)}>
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-background/70 text-primary ring-1 ring-border">
            {icon}
          </span>
        )}
      </CardContent>
    </Card>
  );
}
