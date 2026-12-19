import { Badge } from '@/components/ui/badge';
import { timeAgo } from '@/lib/format';

const STYLES: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'muted' }> = {
  FRESH: { label: 'Fresh', variant: 'success' },
  AGING: { label: 'Aging', variant: 'warning' },
  STALE: { label: 'Stale', variant: 'destructive' },
  UNKNOWN: { label: 'No update', variant: 'muted' },
};

export function FreshnessBadge({
  status,
  updatedAt,
}: {
  status: string;
  updatedAt?: string | null;
}) {
  const style = STYLES[status] ?? STYLES.UNKNOWN;
  return (
    <span className="inline-flex items-center gap-2">
      <Badge variant={style.variant}>
        <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-current" />
        {style.label}
      </Badge>
      {updatedAt !== undefined && <span className="text-xs text-muted-foreground">{timeAgo(updatedAt)}</span>}
    </span>
  );
}
