import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { freshnessStatus, type FreshnessStatus } from '../facilities/facilities.service';
import { AvailabilityQueryDto } from './dto/inventory.dto';
import { buildEligibilityWhere } from './availability.rules';

export interface AvailabilityBucket {
  cityId: string;
  cityName: string;
  bloodGroup: string;
  component: string;
  availableUnits: number;
  facilityCount: number;
  nearestExpiry: string | null;
  dataFreshnessAt: string | null;
  freshnessStatus: FreshnessStatus;
}

export interface FacilityAvailabilityRow {
  facilityId: string;
  facilityName: string;
  cityId: string;
  cityName: string;
  pinCode: string;
  phone: string;
  emergencyPhone: string | null;
  bloodGroup: string;
  component: string;
  availableUnits: number;
  nearestExpiry: string | null;
  dataFreshnessAt: string | null;
  freshnessStatus: FreshnessStatus;
}

const CACHE_TTL_SECONDS = 30;

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** City-wise aggregated availability for the public site and mobile app. */
  async search(query: AvailabilityQueryDto): Promise<AvailabilityBucket[]> {
    return this.cached(`availability:search:${this.hash(query)}`, () => this.computeSearch(query));
  }

  private async computeSearch(query: AvailabilityQueryDto): Promise<AvailabilityBucket[]> {
    const grouped = await this.prisma.bloodUnit.groupBy({
      by: ['facilityId', 'bloodGroup', 'component'],
      where: buildEligibilityWhere(query),
      _count: { _all: true },
      _min: { expiryDate: true },
    });
    if (grouped.length === 0) return [];

    const facilities = await this.prisma.bloodBank.findMany({
      where: { id: { in: Array.from(new Set(grouped.map((g) => g.facilityId))) } },
      select: {
        id: true,
        cityId: true,
        dataFreshnessAt: true,
        city: { select: { name: true } },
      },
    });
    const facilityMap = new Map(facilities.map((f) => [f.id, f]));

    const buckets = new Map<string, AvailabilityBucket & { facilityIds: Set<string>; nearest: Date | null }>();
    for (const row of grouped) {
      const facility = facilityMap.get(row.facilityId);
      if (!facility) continue;
      const key = `${facility.cityId}:${row.bloodGroup}:${row.component}`;
      const existing = buckets.get(key);
      const nearest = row._min.expiryDate ?? null;
      if (existing) {
        existing.availableUnits += row._count._all;
        existing.facilityIds.add(row.facilityId);
        if (nearest && (!existing.nearest || nearest < existing.nearest)) existing.nearest = nearest;
        if (
          facility.dataFreshnessAt &&
          (!existing.dataFreshnessAt || facility.dataFreshnessAt.toISOString() > existing.dataFreshnessAt)
        ) {
          existing.dataFreshnessAt = facility.dataFreshnessAt.toISOString();
        }
      } else {
        buckets.set(key, {
          cityId: facility.cityId,
          cityName: facility.city.name,
          bloodGroup: row.bloodGroup,
          component: row.component,
          availableUnits: row._count._all,
          facilityCount: 1,
          nearestExpiry: nearest ? nearest.toISOString() : null,
          dataFreshnessAt: facility.dataFreshnessAt?.toISOString() ?? null,
          freshnessStatus: 'UNKNOWN',
          facilityIds: new Set([row.facilityId]),
          nearest,
        });
      }
    }

    return Array.from(buckets.values())
      .map(({ facilityIds, nearest, ...bucket }) => ({
        ...bucket,
        nearestExpiry: nearest ? nearest.toISOString() : null,
        facilityCount: facilityIds.size,
        freshnessStatus: freshnessStatus(bucket.dataFreshnessAt ? new Date(bucket.dataFreshnessAt) : null),
      }))
      .sort((a, b) => a.cityName.localeCompare(b.cityName) || a.bloodGroup.localeCompare(b.bloodGroup));
  }

  /** Per-facility availability used by the public directory. */
  async facilities(query: AvailabilityQueryDto): Promise<FacilityAvailabilityRow[]> {
    return this.cached(`availability:facilities:${this.hash(query)}`, async () => {
      const grouped = await this.prisma.bloodUnit.groupBy({
        by: ['facilityId', 'bloodGroup', 'component'],
        where: buildEligibilityWhere(query),
        _count: { _all: true },
        _min: { expiryDate: true },
      });
      if (grouped.length === 0) return [];

      const facilities = await this.prisma.bloodBank.findMany({
        where: { id: { in: Array.from(new Set(grouped.map((g) => g.facilityId))) } },
        select: {
          id: true,
          name: true,
          cityId: true,
          pinCode: true,
          phone: true,
          emergencyPhone: true,
          dataFreshnessAt: true,
          city: { select: { name: true } },
        },
      });
      const map = new Map(facilities.map((f) => [f.id, f]));

      const rows: Array<FacilityAvailabilityRow | null> = grouped.map((row) => {
        const facility = map.get(row.facilityId);
        if (!facility) return null;
        return {
          facilityId: facility.id,
          facilityName: facility.name,
          cityId: facility.cityId,
          cityName: facility.city.name,
          pinCode: facility.pinCode,
          phone: facility.phone,
          emergencyPhone: facility.emergencyPhone,
          bloodGroup: row.bloodGroup,
          component: row.component,
          availableUnits: row._count._all,
          nearestExpiry: row._min.expiryDate?.toISOString() ?? null,
          dataFreshnessAt: facility.dataFreshnessAt?.toISOString() ?? null,
          freshnessStatus: freshnessStatus(facility.dataFreshnessAt),
        };
      });

      return rows
        .filter((row): row is FacilityAvailabilityRow => row !== null)
        .sort((a, b) => a.facilityName.localeCompare(b.facilityName) || a.bloodGroup.localeCompare(b.bloodGroup));
    });
  }

  /** Data freshness per facility for the city dashboard. */
  async freshness(cityId?: string) {
    const facilities = await this.prisma.bloodBank.findMany({
      where: { verificationStatus: 'VERIFIED', isActive: true, ...(cityId ? { cityId } : {}) },
      select: {
        id: true,
        name: true,
        cityId: true,
        dataFreshnessAt: true,
        city: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });
    return facilities.map((f) => ({
      facilityId: f.id,
      name: f.name,
      cityId: f.cityId,
      cityName: f.city.name,
      dataFreshnessAt: f.dataFreshnessAt?.toISOString() ?? null,
      status: freshnessStatus(f.dataFreshnessAt),
    }));
  }

  /** Compact totals by blood group (mobile home cards). */
  async summary(query: AvailabilityQueryDto) {
    const grouped = await this.prisma.bloodUnit.groupBy({
      by: ['bloodGroup'],
      where: buildEligibilityWhere(query),
      _count: { _all: true },
    });
    const total = grouped.reduce((sum, row) => sum + row._count._all, 0);
    return {
      totalUnits: total,
      byGroup: grouped
        .map((row) => ({ bloodGroup: row.bloodGroup, units: row._count._all }))
        .sort((a, b) => a.bloodGroup.localeCompare(b.bloodGroup)),
    };
  }

  async invalidate(): Promise<void> {
    await this.redis.deleteByPrefix('availability:');
  }

  private hash(input: unknown): string {
    return createHash('sha256').update(JSON.stringify(input)).digest('hex').slice(0, 24);
  }

  private async cached<T>(key: string, producer: () => Promise<T>): Promise<T> {
    const hit = await this.redis.get(key);
    if (hit) return JSON.parse(hit) as T;
    const value = await producer();
    await this.redis.set(key, JSON.stringify(value), CACHE_TTL_SECONDS);
    return value;
  }
}
