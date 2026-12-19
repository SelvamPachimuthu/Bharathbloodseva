import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BloodComponent, BloodGroup, Prisma } from '@prisma/client';
import { COMPONENT_SHELF_LIFE_DAYS } from '@raktasetu/shared';
import { randomBytes } from 'crypto';
import { AccessService } from '../../common/access/access.service';
import { AuditService } from '../../common/audit/audit.service';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { addDays } from '../../common/utils/slug';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AvailabilityService } from './availability.service';
import { buildEligibilityWhere, isUnitEligible } from './availability.rules';
import {
  DiscardUnitDto,
  ListUnitsQuery,
  RegisterBatchDto,
  RegisterUnitDto,
  ReleaseUnitDto,
  SetThresholdDto,
  TestUnitDto,
} from './dto/inventory.dto';

const ACTIVE_RESERVATION = { status: 'ACTIVE' as const };

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly availability: AvailabilityService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationsService,
    private readonly redis: RedisService,
  ) {}

  // ── Batches & units ─────────────────────────────────────────────────────
  async registerBatch(facilityId: string, dto: RegisterBatchDto, principal: AuthenticatedPrincipal) {
    const facility = await this.requireFacility(facilityId);
    this.access.assertFacilityStaff(principal, facilityId);

    const batch = await this.prisma.bloodBatch.create({
      data: {
        tenantId: facility.tenantId,
        facilityId,
        batchNumber: dto.batchNumber,
        driveName: dto.driveName,
        collectedAt: new Date(dto.collectedAt),
        notes: dto.notes,
        createdByUserId: principal.user.id,
      },
    });
    await this.afterInventoryChange(facilityId, principal, 'BLOOD_BATCH_REGISTERED', 'BloodBatch', batch.id, {
      batchNumber: batch.batchNumber,
    });
    return batch;
  }

  async registerUnit(facilityId: string, dto: RegisterUnitDto, principal: AuthenticatedPrincipal) {
    const facility = await this.requireFacility(facilityId);
    this.access.assertFacilityStaff(principal, facilityId);

    const collectionDate = new Date(dto.collectionDate);
    const shelfLife = COMPONENT_SHELF_LIFE_DAYS[dto.component as keyof typeof COMPONENT_SHELF_LIFE_DAYS] ?? 35;
    const expiryDate = dto.expiryDate ? new Date(dto.expiryDate) : addDays(collectionDate, shelfLife);
    if (Number.isNaN(collectionDate.getTime()) || Number.isNaN(expiryDate.getTime())) {
      throw new BadRequestException('Invalid collection or expiry date');
    }
    if (expiryDate <= collectionDate) throw new BadRequestException('Expiry must be after collection');

    if (dto.batchId) {
      const batch = await this.prisma.bloodBatch.findUnique({ where: { id: dto.batchId } });
      if (!batch || batch.facilityId !== facilityId) throw new BadRequestException('Batch does not belong to facility');
    }

    const uniqueUnitId = dto.uniqueUnitId ?? (await this.generateUnitId(facility.registrationNumber));

    const unit = await this.prisma.$transaction(async (tx) => {
      const created = await tx.bloodUnit.create({
        data: {
          tenantId: facility.tenantId,
          uniqueUnitId,
          facilityId,
          batchId: dto.batchId,
          donationId: dto.donationId,
          bloodGroup: dto.bloodGroup as BloodGroup,
          component: dto.component as BloodComponent,
          collectionDate,
          expiryDate,
          storageLocation: dto.storageLocation,
          notes: dto.notes,
          createdByUserId: principal.user.id,
        },
      });
      await tx.unitEvent.create({
        data: {
          unitId: created.id,
          eventType: 'REGISTERED',
          toStatus: created.status,
          actorUserId: principal.user.id,
        },
      });
      return created;
    });

    await this.afterInventoryChange(facilityId, principal, 'BLOOD_UNIT_REGISTERED', 'BloodUnit', unit.id, {
      uniqueUnitId: unit.uniqueUnitId,
      bloodGroup: unit.bloodGroup,
      component: unit.component,
      expiryDate: unit.expiryDate,
    });
    return unit;
  }

  async listUnits(query: ListUnitsQuery, principal: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const visible = await this.access.visibleFacilityIds(principal);

    const where: Prisma.BloodUnitWhereInput = {};
    if (query.facilityId) {
      if (visible !== null && !visible.includes(query.facilityId)) {
        throw new ForbiddenException('You cannot view this facility');
      }
      where.facilityId = query.facilityId;
    } else if (visible !== null) {
      where.facilityId = { in: visible };
    }
    if (query.status) where.status = query.status as never;
    if (query.bloodGroup) where.bloodGroup = query.bloodGroup as BloodGroup;
    if (query.component) where.component = query.component as BloodComponent;
    if (query.q) where.uniqueUnitId = { contains: query.q, mode: 'insensitive' };
    if (query.expiringInDays !== undefined) {
      where.expiryDate = { gt: new Date(), lte: addDays(new Date(), query.expiringInDays) };
      where.status = { in: ['AVAILABLE', 'RESERVED'] };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.bloodUnit.findMany({
        where,
        include: {
          facility: {
            select: {
              id: true,
              name: true,
              cityId: true,
              verificationStatus: true,
              city: { select: { name: true } },
            },
          },
          reservations: { where: ACTIVE_RESERVATION, select: { id: true, expiresAt: true, targetType: true }, take: 1 },
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.bloodUnit.count({ where }),
    ]);

    return {
      items: items.map((unit) => ({
        ...unit,
        isEligible: isUnitEligible({
          status: unit.status,
          releaseStatus: unit.releaseStatus,
          testingStatus: unit.testingStatus,
          expiryDate: unit.expiryDate,
          activeReservations: unit.reservations.length,
          facilityVerified: unit.facility.verificationStatus === 'VERIFIED',
          facilityActive: true,
        }),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    };
  }

  async getUnit(id: string, principal: AuthenticatedPrincipal) {
    const unit = await this.prisma.bloodUnit.findUnique({
      where: { id },
      include: {
        facility: { include: { city: { include: { district: { include: { state: true } } } } } },
        batch: true,
        events: { orderBy: { createdAt: 'desc' }, take: 100 },
        reservations: { orderBy: { createdAt: 'desc' }, include: { issuance: true, reservedBy: { select: { fullName: true } } } },
        issuances: { orderBy: { issuedAt: 'desc' } },
      },
    });
    if (!unit) throw new NotFoundException('Blood unit not found');
    const canView = await this.canViewFacility(principal, unit.facilityId);
    if (!canView) throw new NotFoundException('Blood unit not found');
    return unit;
  }

  async testUnit(id: string, dto: TestUnitDto, principal: AuthenticatedPrincipal) {
    const unit = await this.requireUnit(id);
    this.access.assertFacilityStaff(principal, unit.facilityId);
    if (['ISSUED', 'DISCARDED'].includes(unit.status)) throw new BadRequestException('Unit can no longer be tested');

    const active = await this.prisma.reservation.count({ where: { unitId: id, status: 'ACTIVE' } });
    if (active > 0) throw new ConflictException('Cancel the active reservation before changing testing status');

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.bloodUnit.update({
        where: { id },
        data: {
          testingStatus: dto.result,
          testedAt: new Date(),
          ...(dto.result !== 'TESTED_NON_REACTIVE' ? { releaseStatus: 'QUARANTINED', releasedAt: null } : {}),
          version: { increment: 1 },
        },
      });
      await tx.unitEvent.create({
        data: {
          unitId: id,
          eventType: 'TESTED',
          fromStatus: unit.testingStatus,
          toStatus: dto.result,
          actorUserId: principal.user.id,
          reason: dto.notes,
        },
      });
      return result;
    });

    await this.afterInventoryChange(unit.facilityId, principal, 'BLOOD_UNIT_TESTED', 'BloodUnit', id, {
      result: dto.result,
    });
    return updated;
  }

  async releaseUnit(id: string, dto: ReleaseUnitDto, principal: AuthenticatedPrincipal) {
    const unit = await this.requireUnit(id);
    this.access.assertFacilityStaff(principal, unit.facilityId);
    if (['ISSUED', 'DISCARDED'].includes(unit.status)) throw new BadRequestException('Unit can no longer be released');
    if (unit.testingStatus !== 'TESTED_NON_REACTIVE') {
      throw new BadRequestException('Only non-reactive tested units can be released');
    }
    if (unit.expiryDate <= new Date()) throw new BadRequestException('Unit is expired');
    if (unit.status === 'DISCARDED') throw new BadRequestException('Unit is discarded');

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.bloodUnit.update({
        where: { id },
        data: {
          releaseStatus: 'RELEASED',
          releasedAt: new Date(),
          storageLocation: dto.storageLocation ?? unit.storageLocation,
          version: { increment: 1 },
        },
      });
      await tx.unitEvent.create({
        data: {
          unitId: id,
          eventType: 'RELEASED',
          fromStatus: unit.releaseStatus,
          toStatus: 'RELEASED',
          actorUserId: principal.user.id,
        },
      });
      return result;
    });

    await this.afterInventoryChange(unit.facilityId, principal, 'BLOOD_UNIT_RELEASED', 'BloodUnit', id, {});
    return updated;
  }

  async discardUnit(id: string, dto: DiscardUnitDto, principal: AuthenticatedPrincipal) {
    const unit = await this.requireUnit(id);
    this.access.assertFacilityStaff(principal, unit.facilityId);
    if (['ISSUED', 'DISCARDED'].includes(unit.status)) throw new BadRequestException('Unit can no longer be discarded');
    const active = await this.prisma.reservation.count({ where: { unitId: id, status: 'ACTIVE' } });
    if (active > 0) throw new ConflictException('Cancel the active reservation before discarding');

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.bloodUnit.update({
        where: { id },
        data: { status: 'DISCARDED', releaseStatus: 'DISCARDED', version: { increment: 1 } },
      });
      await tx.unitEvent.create({
        data: {
          unitId: id,
          eventType: 'DISCARDED',
          fromStatus: unit.status,
          toStatus: 'DISCARDED',
          actorUserId: principal.user.id,
          reason: dto.reason,
        },
      });
      return result;
    });

    await this.afterInventoryChange(unit.facilityId, principal, 'BLOOD_UNIT_DISCARDED', 'BloodUnit', id, {
      reason: dto.reason,
    });
    return updated;
  }

  // ── Stock thresholds & low-stock alerts ────────────────────────────────
  async listThresholds(facilityId: string, principal: AuthenticatedPrincipal) {
    await this.requireFacility(facilityId);
    this.access.assertFacilityStaff(principal, facilityId);
    return this.prisma.stockThreshold.findMany({
      where: { facilityId },
      orderBy: [{ bloodGroup: 'asc' }, { component: 'asc' }],
    });
  }

  async setThreshold(facilityId: string, dto: SetThresholdDto, principal: AuthenticatedPrincipal) {
    const facility = await this.requireFacility(facilityId);
    this.access.assertFacilityStaff(principal, facilityId);
    const threshold = await this.prisma.stockThreshold.upsert({
      where: {
        facilityId_bloodGroup_component: {
          facilityId,
          bloodGroup: dto.bloodGroup as BloodGroup,
          component: dto.component as BloodComponent,
        },
      },
      update: { minimumUnits: dto.minimumUnits },
      create: {
        tenantId: facility.tenantId,
        facilityId,
        bloodGroup: dto.bloodGroup as BloodGroup,
        component: dto.component as BloodComponent,
        minimumUnits: dto.minimumUnits,
      },
    });
    await this.audit.log({
      tenantId: facility.tenantId,
      actorUserId: principal.user.id,
      action: 'STOCK_THRESHOLD_UPDATED',
      entityType: 'StockThreshold',
      entityId: threshold.id,
      after: { bloodGroup: dto.bloodGroup, component: dto.component, minimumUnits: dto.minimumUnits },
    });
    return threshold;
  }

  /** Worker job: compares eligible stock with configured thresholds. */
  async checkLowStock() {
    const thresholds = await this.prisma.withService((tx) => tx.stockThreshold.findMany());
    const alerts: Array<{ facilityId: string; bloodGroup: string; component: string; available: number; minimum: number }> = [];

    for (const threshold of thresholds) {
      const available = await this.prisma.bloodUnit.count({
        where: {
          ...buildEligibilityWhere({
            bloodGroup: threshold.bloodGroup,
            component: threshold.component,
          }),
          facilityId: threshold.facilityId,
        },
      });

      if (available >= threshold.minimumUnits) continue;

      const dedupeKey = `lowstock:${threshold.id}:${new Date().toISOString().slice(0, 10)}`;
      const first = await this.redis.setIfAbsent(dedupeKey, '1', 24 * 60 * 60);
      if (!first) continue;

      const staff = await this.prisma.membership.findMany({
        where: { facilityId: threshold.facilityId, isActive: true },
        select: { userId: true },
      });
      await this.notifications.notify({
        userIds: staff.map((s) => s.userId),
        tenantId: threshold.tenantId,
        title: 'Low blood stock',
        body: `${threshold.bloodGroup.replace('_', ' ')} ${threshold.component.replaceAll('_', ' ')}: ${available} unit(s) available (minimum ${threshold.minimumUnits}).`,
        channels: ['PUSH', 'EMAIL'],
        metadata: { type: 'LOW_STOCK', facilityId: threshold.facilityId },
      });

      alerts.push({
        facilityId: threshold.facilityId,
        bloodGroup: threshold.bloodGroup,
        component: threshold.component,
        available,
        minimum: threshold.minimumUnits,
      });
    }
    return { checked: thresholds.length, alerts: alerts.length, details: alerts };
  }

  // ── Scheduled maintenance ──────────────────────────────────────────────
  async scanExpiry() {
    const result = await this.prisma.withService(async (tx) => {
      const units = await tx.bloodUnit.findMany({
        where: { expiryDate: { lte: new Date() }, status: { in: ['AVAILABLE', 'RESERVED'] } },
        select: { id: true, status: true },
        take: 1000,
      });
      let expired = 0;
      let reservationsReleased = 0;
      for (const unit of units) {
        if (unit.status === 'RESERVED') {
          const released = await tx.reservation.updateMany({
            where: { unitId: unit.id, status: 'ACTIVE' },
            data: { status: 'EXPIRED' },
          });
          reservationsReleased += released.count;
        }
        await tx.bloodUnit.update({
          where: { id: unit.id },
          data: { status: 'EXPIRED', version: { increment: 1 } },
        });
        await tx.unitEvent.create({
          data: {
            unitId: unit.id,
            eventType: 'EXPIRED',
            fromStatus: unit.status,
            toStatus: 'EXPIRED',
            reason: 'Scheduled expiry sweep',
          },
        });
        expired += 1;
      }
      return { expired, reservationsReleased };
    });
    if (result.expired > 0) await this.availability.invalidate();
    return result;
  }

  async snapshotInventory() {
    const inserted = await this.prisma.withService(
      (tx) =>
        tx.$executeRaw`
          INSERT INTO inventory_snapshots (
            id, "tenantId", "facilityId", "cityId", "bloodGroup", component,
            "availableUnits", "reservedUnits", "expiringIn7Days", "capturedAt"
          )
          SELECT
            gen_random_uuid(), b."tenantId", b.id, b."cityId", u."bloodGroup", u.component,
            COUNT(*) FILTER (
              WHERE u.status = 'AVAILABLE'
                AND u."releaseStatus" = 'RELEASED'
                AND u."testingStatus" = 'TESTED_NON_REACTIVE'
                AND u."expiryDate" > now()
                AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r."unitId" = u.id AND r.status = 'ACTIVE')
            )::int,
            COUNT(*) FILTER (WHERE u.status = 'RESERVED')::int,
            COUNT(*) FILTER (
              WHERE u."expiryDate" BETWEEN now() AND now() + interval '7 days'
                AND u.status IN ('AVAILABLE', 'RESERVED')
            )::int,
            now()
          FROM blood_banks b
          JOIN blood_units u ON u."facilityId" = b.id
          GROUP BY b."tenantId", b.id, b."cityId", u."bloodGroup", u.component
        `,
    );
    return { rows: inserted };
  }

  /** Facility-level inventory report (JSON export used by the portal). */
  async facilityReport(facilityId: string, principal: AuthenticatedPrincipal) {
    const facility = await this.requireFacility(facilityId);
    this.access.assertFacilityStaff(principal, facilityId);
    const now = new Date();

    const [byStatus, availableByGroup, expiring7, expiring30, activeReservations, issued30] = await Promise.all([
      this.prisma.bloodUnit.groupBy({ by: ['status'], where: { facilityId }, _count: { _all: true } }),
      this.prisma.bloodUnit.groupBy({
        by: ['bloodGroup', 'component'],
        where: {
          ...buildEligibilityWhere({}),
          facilityId,
        },
        _count: { _all: true },
        _min: { expiryDate: true },
      }),
      this.prisma.bloodUnit.count({
        where: { facilityId, expiryDate: { gt: now, lte: addDays(now, 7) }, status: { in: ['AVAILABLE', 'RESERVED'] } },
      }),
      this.prisma.bloodUnit.count({
        where: { facilityId, expiryDate: { gt: now, lte: addDays(now, 30) }, status: { in: ['AVAILABLE', 'RESERVED'] } },
      }),
      this.prisma.reservation.count({ where: { unit: { facilityId }, status: 'ACTIVE' } }),
      this.prisma.issuance.count({ where: { unit: { facilityId }, issuedAt: { gte: addDays(now, -30) } } }),
    ]);

    return {
      facility: { id: facility.id, name: facility.name, registrationNumber: facility.registrationNumber },
      generatedAt: now.toISOString(),
      unitsByStatus: Object.fromEntries(byStatus.map((row) => [row.status, row._count._all])),
      availableByGroup: availableByGroup.map((row) => ({
        bloodGroup: row.bloodGroup,
        component: row.component,
        units: row._count._all,
        nearestExpiry: row._min.expiryDate,
      })),
      expiringIn7Days: expiring7,
      expiringIn30Days: expiring30,
      activeReservations,
      issuedLast30Days: issued30,
      note: 'Available counts include only released, non-reactive, unexpired, unreserved units at this facility.',
    };
  }

  // ── Hospital stock ─────────────────────────────────────────────────────
  async hospitalStock(hospitalId: string, principal: AuthenticatedPrincipal) {    const hospital = await this.prisma.hospital.findUnique({ where: { id: hospitalId } });
    if (!hospital) throw new NotFoundException('Hospital not found');
    if (!this.access.isPlatformAdmin(principal) && !principal.memberships.some((m) => m.facilityId === hospitalId)) {
      throw new ForbiddenException('Not authorized for this hospital');
    }
    return this.prisma.hospitalStockUnit.findMany({
      where: { hospitalId },
      include: {
        unit: { select: { uniqueUnitId: true, bloodGroup: true, component: true, expiryDate: true } },
        issuance: { select: { id: true, issuedAt: true, externalCrossMatchRef: true } },
      },
      orderBy: { receivedAt: 'desc' },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────
  private async requireFacility(id: string) {
    const facility = await this.prisma.bloodBank.findUnique({ where: { id } });
    if (!facility) throw new NotFoundException('Blood bank not found');
    return facility;
  }

  private async requireUnit(id: string) {
    const unit = await this.prisma.bloodUnit.findUnique({ where: { id } });
    if (!unit) throw new NotFoundException('Blood unit not found');
    return unit;
  }

  private async canViewFacility(
    principal: AuthenticatedPrincipal,
    facilityId: string,
  ): Promise<boolean> {
    if (this.access.isPlatformAdmin(principal)) return true;
    if (principal.memberships.some((m) => m.facilityId === facilityId)) return true;
    const facility = await this.prisma.bloodBank.findUnique({ where: { id: facilityId }, select: { cityId: true } });
    if (!facility) return false;
    try {
      await this.access.assertRegionAccess(principal, facility.cityId);
      return true;
    } catch {
      return false;
    }
  }

  private async generateUnitId(registrationNumber: string): Promise<string> {
    for (let i = 0; i < 5; i++) {
      const candidate = `${registrationNumber}-${new Date()
        .toISOString()
        .slice(2, 10)
        .replace(/-/g, '')}-${randomBytes(3).toString('hex').toUpperCase()}`;
      const exists = await this.prisma.bloodUnit.findUnique({ where: { uniqueUnitId: candidate } });
      if (!exists) return candidate;
    }
    throw new ConflictException('Could not allocate a unique unit id');
  }

  private async afterInventoryChange(
    facilityId: string,
    principal: AuthenticatedPrincipal,
    action: string,
    entityType: string,
    entityId: string,
    after: Record<string, unknown>,
  ) {
    const facility = await this.prisma.bloodBank.update({
      where: { id: facilityId },
      data: { dataFreshnessAt: new Date() },
      select: { tenantId: true },
    });
    await this.availability.invalidate();
    this.realtime.emitToFacility(facilityId, 'inventory.updated', { facilityId, action, entityId });
    this.realtime.emitToTenant(facility.tenantId, 'inventory.updated', { facilityId, action, entityId });
    await this.audit.log({
      tenantId: facility.tenantId,
      actorUserId: principal.user.id,
      action,
      entityType,
      entityId,
      after,
    });
  }
}
