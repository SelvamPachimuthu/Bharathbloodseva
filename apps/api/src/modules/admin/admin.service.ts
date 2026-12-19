import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AccessService } from '../../common/access/access.service';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { EmergencyService } from '../emergency/emergency.service';
import { AvailabilityService } from '../inventory/availability.service';
import { InventoryService } from '../inventory/inventory.service';
import { ReservationService } from '../inventory/reservation.service';
import { AdminUsersQuery, AuditLogQuery, EmergencyMonitorQuery, VerificationQueueQuery } from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly availability: AvailabilityService,
    private readonly inventory: InventoryService,
    private readonly reservations: ReservationService,
    private readonly emergency: EmergencyService,
  ) {}

  /** Super Admin platform overview. */
  async platformOverview() {
    const [tenants, users, donors, bloodBanks, hospitals, units, requests, subscriptions, recentAudits] =
      await Promise.all([
        this.prisma.withService((tx) => tx.tenant.count()),
        this.prisma.withService((tx) => tx.user.count()),
        this.prisma.withService((tx) => tx.donorProfile.count()),
        this.prisma.withService((tx) => tx.bloodBank.count()),
        this.prisma.withService((tx) => tx.hospital.count()),
        this.prisma.withService((tx) =>
          tx.bloodUnit.groupBy({ by: ['status'], _count: { _all: true } }),
        ),
        this.prisma.withService((tx) =>
          tx.emergencyRequest.groupBy({ by: ['status'], _count: { _all: true } }),
        ),
        this.prisma.withService((tx) =>
          tx.subscription.groupBy({ by: ['status'], _count: { _all: true } }),
        ),
        this.prisma.withService((tx) => tx.auditLog.count({ where: { createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } } })),
      ]);

    const pendingVerifications = await this.prisma.withService((tx) =>
      Promise.all([
        tx.bloodBank.count({ where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
        tx.hospital.count({ where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      ]),
    );

    return {
      tenants,
      users,
      donors,
      bloodBanks,
      hospitals,
      pendingVerifications: { bloodBanks: pendingVerifications[0], hospitals: pendingVerifications[1] },
      unitsByStatus: Object.fromEntries(units.map((u) => [u.status, u._count._all])),
      emergencyRequestsByStatus: Object.fromEntries(requests.map((r) => [r.status, r._count._all])),
      subscriptionsByStatus: Object.fromEntries(subscriptions.map((s) => [s.status, s._count._all])),
      auditsLast24h: recentAudits,
      generatedAt: new Date().toISOString(),
    };
  }

  /** City / District administrator overview. */
  async regionOverview(principal: AuthenticatedPrincipal, cityId?: string) {
    const cityIds = await this.scopedCityIds(principal, cityId);

    const facilities = await this.prisma.bloodBank.findMany({
      where: { cityId: { in: cityIds } },
      select: { id: true, verificationStatus: true, dataFreshnessAt: true, cityId: true },
    });
    const facilityIds = facilities.map((f) => f.id);
    const hospitals = await this.prisma.hospital.count({ where: { cityId: { in: cityIds } } });

    const [unitsByStatus, requestsByStatus, donors] = await Promise.all([
      this.prisma.bloodUnit.groupBy({
        by: ['status'],
        where: { facilityId: { in: facilityIds } },
        _count: { _all: true },
      }),
      this.prisma.emergencyRequest.groupBy({
        by: ['status'],
        where: { cityId: { in: cityIds } },
        _count: { _all: true },
      }),
      this.prisma.donorProfile.count({ where: { cityId: { in: cityIds } } }),
    ]);

    const freshness = facilities.map((f) => {
      const ageHours = f.dataFreshnessAt ? (Date.now() - f.dataFreshnessAt.getTime()) / 3600_000 : null;
      return {
        facilityId: f.id,
        status:
          ageHours === null ? 'UNKNOWN' : ageHours <= 24 ? 'FRESH' : ageHours <= 72 ? 'AGING' : 'STALE',
        ageHours: ageHours === null ? null : Math.round(ageHours),
      };
    });

    const availabilitySummary = await Promise.all(
      cityIds.slice(0, 10).map(async (id) => ({
        cityId: id,
        availability: await this.availability.search({ cityId: id }),
      })),
    );

    return {
      cityIds,
      facilities: {
        total: facilities.length,
        verified: facilities.filter((f) => f.verificationStatus === 'VERIFIED').length,
        pending: facilities.filter((f) => ['PENDING', 'UNDER_REVIEW'].includes(f.verificationStatus)).length,
        freshness,
        staleCount: freshness.filter((f) => f.status === 'STALE').length,
      },
      hospitals,
      donors,
      unitsByStatus: Object.fromEntries(unitsByStatus.map((u) => [u.status, u._count._all])),
      emergencyRequestsByStatus: Object.fromEntries(requestsByStatus.map((r) => [r.status, r._count._all])),
      availabilitySummary,
      generatedAt: new Date().toISOString(),
    };
  }

  async verificationQueue(query: VerificationQueueQuery) {
    const status = (query.status === 'OPEN'
      ? { in: ['PENDING', 'UNDER_REVIEW'] }
      : (query.status ?? 'PENDING')) as never;
    const [bloodBanks, hospitals] = await Promise.all([
      query.type === 'hospital'
        ? []
        : this.prisma.bloodBank.findMany({
            where: { verificationStatus: status },
            include: { city: { select: { name: true } } },
            orderBy: { createdAt: 'asc' },
            take: 100,
          }),
      query.type === 'blood-bank'
        ? []
        : this.prisma.hospital.findMany({
            where: { verificationStatus: status },
            include: { city: { select: { name: true } } },
            orderBy: { createdAt: 'asc' },
            take: 100,
          }),
    ]);
    return { bloodBanks, hospitals, total: bloodBanks.length + hospitals.length };
  }

  async users(query: AdminUsersQuery, principal: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const visibleFacilities = await this.access.visibleFacilityIds(principal);

    const membershipFilter: Prisma.MembershipWhereInput = {};
    if (query.role) membershipFilter.role = query.role as never;
    if (visibleFacilities !== null) membershipFilter.facilityId = { in: visibleFacilities };

    const where: Prisma.UserWhereInput = {
      ...(query.q
        ? {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
              { phone: { contains: query.q } },
            ],
          }
        : {}),
      ...(Object.keys(membershipFilter).length > 0 ? { memberships: { some: membershipFilter } } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
          memberships: {
            select: { role: true, facilityId: true, regionCityId: true, regionDistrictId: true, tenantId: true },
          },
          donorProfile: { select: { bloodGroup: true, totalDonations: true, cityId: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
  }

  async auditLogs(query: AuditLogQuery, principal: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const where: Prisma.AuditLogWhereInput = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
      ...(query.action ? { action: { contains: query.action, mode: 'insensitive' } } : {}),
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const run = (client: Pick<Prisma.TransactionClient, 'auditLog'>) =>
      Promise.all([
        client.auditLog.findMany({
          where,
          include: { actor: { select: { fullName: true, email: true } } },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        client.auditLog.count({ where }),
      ]);

    const [items, total] = this.access.isPlatformAdmin(principal)
      ? await this.prisma.withService((tx) => run(tx))
      : await this.prisma.withTenant({ tenantId: principal.activeTenantId, userId: principal.user.id }, (tx) => run(tx));

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
  }

  async emergencyMonitor(query: EmergencyMonitorQuery, principal: AuthenticatedPrincipal) {
    const result = await this.emergency.list(
      { status: query.status, cityId: query.cityId, urgency: query.urgency, page: 1, pageSize: 50 },
      principal,
    );
    const regionCityIds = principal.memberships.map((m) => m.regionCityId).filter(Boolean) as string[];
    const stats = await this.prisma.emergencyRequest.groupBy({
      by: ['status', 'urgency'],
      where: {
        AND: [
          ...(query.cityId ? [{ cityId: query.cityId }] : []),
          ...(regionCityIds.length ? [{ cityId: { in: regionCityIds } }] : []),
        ],
      },
      _count: { _all: true },
    });
    return {
      items: result.items,
      stats: stats.map((s) => ({ status: s.status, urgency: s.urgency, count: s._count._all })),
    };
  }

  inventoryFreshness(cityId?: string) {
    return this.availability.freshness(cityId);
  }

  async runJob(job: string) {
    switch (job) {
      case 'expiry-scan':
        return this.inventory.scanExpiry();
      case 'snapshot':
        return this.inventory.snapshotInventory();
      case 'low-stock':
        return this.inventory.checkLowStock();
      case 'expire-reservations':
        return this.reservations.expireReservations();
      case 'expire-requests':
        return this.emergency.expireRequests();
      default:
        throw new BadRequestException(`Unknown job ${job}`);
    }
  }

  private async scopedCityIds(principal: AuthenticatedPrincipal, requestedCityId?: string): Promise<string[]> {
    if (this.access.isPlatformAdmin(principal)) {
      if (requestedCityId) return [requestedCityId];
      return (await this.prisma.regionCity.findMany({ where: { isActive: true }, select: { id: true }, take: 50 })).map(
        (c) => c.id,
      );
    }
    const ids = new Set<string>();
    for (const membership of principal.memberships) {
      if (membership.regionCityId) ids.add(membership.regionCityId);
      if (membership.regionDistrictId) {
        const cities = await this.prisma.regionCity.findMany({
          where: { districtId: membership.regionDistrictId },
          select: { id: true },
        });
        for (const city of cities) ids.add(city.id);
      }
    }
    if (requestedCityId) {
      if (!ids.has(requestedCityId)) throw new BadRequestException('Outside your administrative region');
      return [requestedCityId];
    }
    return Array.from(ids);
  }
}
