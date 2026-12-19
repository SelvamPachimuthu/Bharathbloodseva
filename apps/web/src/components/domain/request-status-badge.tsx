import { Badge } from '@/components/ui/badge';
import { titleCase } from '@/lib/format';

const VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'muted'> = {
  SUBMITTED: 'secondary',
  VERIFIED: 'secondary',
  SEARCHING: 'warning',
  CONFIRMED: 'success',
  PARTIALLY_FULFILLED: 'warning',
  FULFILLED: 'success',
  UNFULFILLED: 'destructive',
  REJECTED: 'destructive',
  CANCELLED: 'muted',
  EXPIRED: 'muted',
};

export function RequestStatusBadge({ status }: { status: string }) {
  return <Badge variant={VARIANTS[status] ?? 'secondary'}>{titleCase(status)}</Badge>;
}

export function UrgencyBadge({ urgency }: { urgency: string }) {
  const variant = urgency === 'CRITICAL' ? 'destructive' : urgency === 'URGENT' ? 'warning' : 'muted';
  return <Badge variant={variant}>{titleCase(urgency)}</Badge>;
}
