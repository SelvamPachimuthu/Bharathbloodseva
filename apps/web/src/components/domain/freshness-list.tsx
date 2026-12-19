'use client';

import { Activity } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { FreshnessBadge } from '@/components/domain/freshness-badge';
import { useApi } from '@/hooks/use-api';

interface FreshnessRow {
  facilityId: string;
  name: string;
  cityName: string;
  dataFreshnessAt: string | null;
  status: string;
}

export function FreshnessList({ cityId }: { cityId?: string }) {
  const { data, loading, error } = useApi<FreshnessRow[]>(
    `/availability/freshness${cityId ? `?cityId=${cityId}` : ''}`,
    { auth: false },
  );

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4 text-primary" /> Inventory data freshness
        </CardTitle>
        <span className="text-xs text-muted-foreground">Fresh ≤24h · Aging ≤72h · Stale &gt;72h</span>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        )}
        {error && <p className="text-sm text-destructive">Could not load freshness: {error}</p>}
        {!loading && !error && (data?.length ?? 0) === 0 && (
          <p className="text-sm text-muted-foreground">No verified facilities yet.</p>
        )}
        <div className="divide-y">
          {(data ?? []).map((row) => (
            <div key={row.facilityId} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{row.name}</p>
                <p className="text-xs text-muted-foreground">{row.cityName}</p>
              </div>
              <FreshnessBadge status={row.status} updatedAt={row.dataFreshnessAt} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
