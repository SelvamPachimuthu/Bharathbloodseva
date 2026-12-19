import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BloodComponent, BloodGroup, Prisma, UnitReleaseStatus, UnitStatus, UnitTestingStatus } from '@prisma/client';
import { AccessService } from '../../common/access/access.service';
import { AuditService } from '../../common/audit/audit.service';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { AvailabilityService } from './availability.service';
import { IssueUnitsDto, ListReservationsQuery, ReserveUnitsDto } from './dto/inventory.dto';

interface LockedUnit {
  id: string;
  facilityId: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  expiryDate: Date;
  status: UnitStatus;
  releaseStatus: UnitReleaseStatus;
  testingStatus: UnitTestingStatus;
  version: number;
}

const MAX_ATTEMPTS = 3;

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Reservation & issuance engine.
 *
 * Concurrency strategy:
 *  1. SERIALIZABLE transaction
 *  2. SELECT … FOR UPDATE on candidate units (expiry order)
 *  3. optimistic version check on update
 *  4. partial unique index `one_active_reservation_per_unit` as last guard
 *  5. bounded retries on serialization failures
 */
@Injectable()
export class ReservationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly availability: AvailabilityService,
    private readonly realtime: RealtimeService,
    private readonly encryption: EncryptionService,
  ) {}

  async reserve(dto: ReserveUnitsDto, principal: AuthenticatedPrincipal) {
    const unitIds = Array.from(new Set(dto.unitIds));
    if (unitIds.length !== dto.unitIds.length) throw new BadRequestException('Duplicate unit ids');

    const units = await this.prisma.bloodUnit.findMany({
      where: { id: { in: unitIds } },
      select: { id: true, facilityId: true, tenantId: true },
    });
    if (units.length !== unitIds.length) throw new NotFoundException('One or more units do not exist');

    const facilityIds = Array.from(new Set(units.map((u) => u.facilityId)));
    if (facilityIds.length !== 1) {
      throw new BadRequestException('Reserve units from one facility per request');
    }
    const facilityId = facilityIds[0];
    const tenantId = units[0].tenantId;
    this.access.assertFacilityStaff(principal, facilityId);

    if (dto.targetType === 'EMERGENCY_REQUEST' && !dto.emergencyRequestId) {
      throw new BadRequestException('emergencyRequestId is required for emergency reservations');
    }
    if (dto.emergencyRequestId) {
      const request = await this.prisma.emergencyRequest.findUnique({
        where: { id: dto.emergencyRequestId },
        select: { id: true, status: true, bloodGroup: true, component: true },
      });
      if (!request) throw new NotFoundException('Emergency request not found');
      if (['FULFILLED', 'CANCELLED', 'EXPIRED', 'REJECTED', 'UNFULFILLED'].includes(request.status)) {
        throw new BadRequestException('Emergency request is closed');
      }
    }

    const ttlMinutes = dto.ttlMinutes ?? (dto.targetType === 'EMERGENCY_REQUEST' ? 30 : 120);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const result = await this.prisma.withSerializableTenant({ tenantId, userId: principal.user.id }, async (tx) => {
          const rows = await tx.$queryRaw<LockedUnit[]>`
            SELECT id, "facilityId", "bloodGroup", component, "expiryDate", status,
                   "releaseStatus", "testingStatus", version
            FROM blood_units
            WHERE id::text IN (${Prisma.join(unitIds)})
            ORDER BY "expiryDate" ASC
            FOR UPDATE
          `;
          if (rows.length !== unitIds.length) throw new NotFoundException('One or more units do not exist');

          const facility = await tx.bloodBank.findUnique({
            where: { id: facilityId },
            select: { verificationStatus: true },
          });
          if (facility?.verificationStatus !== 'VERIFIED') {
            throw new BadRequestException('Facility is not verified');
          }

          const request = dto.emergencyRequestId
            ? await tx.emergencyRequest.findUnique({
                where: { id: dto.emergencyRequestId },
                select: { bloodGroup: true, component: true },
              })
            : null;
          if (dto.emergencyRequestId && !request) throw new NotFoundException('Emergency request not found');

          const active = await tx.reservation.count({
            where: { unitId: { in: unitIds }, status: 'ACTIVE' },
          });
          if (active > 0) throw new ConflictException('One or more units are already reserved');

          const now = new Date();
          const created: Array<{ id: string; unitId: string; expiresAt: Date }> = [];

          for (const row of rows) {
            if (
              row.status !== 'AVAILABLE' ||
              row.releaseStatus !== 'RELEASED' ||
              row.testingStatus !== 'TESTED_NON_REACTIVE' ||
              row.expiryDate.getTime() <= now.getTime()
            ) {
              throw new ConflictException(`Unit ${row.id} is not available for reservation`);
            }
            if (request && (row.bloodGroup !== request.bloodGroup || row.component !== request.component)) {
              throw new BadRequestException('Units must match the requested blood group and component');
            }

            const updated = await tx.bloodUnit.updateMany({
              where: { id: row.id, version: row.version },
              data: { status: 'RESERVED', version: { increment: 1 } },
            });
            if (updated.count !== 1) throw new ConflictException('Concurrent inventory modification');

            const reservation = await tx.reservation.create({
              data: {
                tenantId,
                unitId: row.id,
                emergencyRequestId: dto.emergencyRequestId,
                targetType: dto.targetType,
                hospitalId: dto.hospitalId,
                reservedByUserId: principal.user.id,
                expiresAt,
                notes: dto.notes,
              },
            });
            await tx.unitEvent.create({
              data: {
                unitId: row.id,
                eventType: 'RESERVED',
                fromStatus: 'AVAILABLE',
                toStatus: 'RESERVED',
                actorUserId: principal.user.id,
                reason: dto.notes,
              },
            });
            created.push({ id: reservation.id, unitId: row.id, expiresAt: reservation.expiresAt });
          }
          return created;
        });

        await this.availability.invalidate();
        await this.touchFacility(facilityId);
        this.realtime.emitToFacility(facilityId, 'inventory.reservation.created', {
          unitIds,
          expiresAt,
        });
        if (dto.emergencyRequestId) {
          this.realtime.emitToRequest(dto.emergencyRequestId, 'emergency.reservation.created', { unitIds });
        }
        await this.audit.log({
          tenantId,
          actorUserId: principal.user.id,
          action: 'UNITS_RESERVED',
          entityType: 'Reservation',
          entityId: result[0]?.id,
          after: {
            unitIds,
            targetType: dto.targetType,
            emergencyRequestId: dto.emergencyRequestId,
            expiresAt,
          },
        });
        return { reservations: result, unitCount: result.length, expiresAt };
      } catch (error) {
        if (attempt < MAX_ATTEMPTS && this.isRetryable(error)) {
          await delay(25 * attempt + Math.floor(Math.random() * 25));
          continue;
        }
        throw error;
      }
    }
    throw new ConflictException('Could not reserve units, please retry');
  }

  async cancel(reservationId: string, principal: AuthenticatedPrincipal, reason = 'Cancelled by user') {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { unit: { select: { id: true, facilityId: true, tenantId: true } } },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');
    if (reservation.status !== 'ACTIVE') throw new BadRequestException('Reservation is not active');

    const request = reservation.emergencyRequestId
      ? await this.prisma.emergencyRequest.findUnique({
          where: { id: reservation.emergencyRequestId },
          select: { requesterUserId: true },
        })
      : null;

    const allowed =
      this.access.isPlatformAdmin(principal) ||
      principal.memberships.some((m) => m.facilityId === reservation.unit.facilityId) ||
      request?.requesterUserId === principal.user.id;
    if (!allowed) throw new ForbiddenException('Not authorized to cancel this reservation');

    await this.prisma.withSerializableTenant(
      { tenantId: reservation.unit.tenantId, userId: principal.user.id },
      async (tx) => {
        const changed = await tx.reservation.updateMany({
          where: { id: reservationId, status: 'ACTIVE' },
          data: { status: 'CANCELLED' },
        });
        if (changed.count !== 1) throw new ConflictException('Reservation changed concurrently');

        const unit = await tx.bloodUnit.findUnique({ where: { id: reservation.unitId } });
        if (unit && !['ISSUED', 'DISCARDED'].includes(unit.status)) {
          await tx.bloodUnit.update({
            where: { id: unit.id },
            data: {
              status: unit.expiryDate <= new Date() ? 'EXPIRED' : 'AVAILABLE',
              version: { increment: 1 },
            },
          });
        }
        await tx.unitEvent.create({
          data: {
            unitId: reservation.unitId,
            eventType: 'RESERVATION_CANCELLED',
            fromStatus: 'RESERVED',
            toStatus: unit?.expiryDate && unit.expiryDate <= new Date() ? 'EXPIRED' : 'AVAILABLE',
            actorUserId: principal.user.id,
            reason,
          },
        });
      },
    );

    await this.availability.invalidate();
    await this.touchFacility(reservation.unit.facilityId);
    this.realtime.emitToFacility(reservation.unit.facilityId, 'inventory.reservation.cancelled', {
      reservationId,
      unitId: reservation.unitId,
    });
    await this.audit.log({
      tenantId: reservation.unit.tenantId,
      actorUserId: principal.user.id,
      action: 'RESERVATION_CANCELLED',
      entityType: 'Reservation',
      entityId: reservationId,
      before: { status: 'ACTIVE' },
      after: { status: 'CANCELLED', reason },
    });
    return { id: reservationId, status: 'CANCELLED' };
  }

  /** Worker job: releases reservations past their hold window. */
  async expireReservations() {
    const processed = await this.prisma.withService(async (tx) => {
      const expired = await tx.reservation.findMany({
        where: { status: 'ACTIVE', expiresAt: { lte: new Date() } },
        include: { unit: { select: { id: true, status: true, expiryDate: true } } },
        take: 300,
      });
      let count = 0;
      for (const reservation of expired) {
        const changed = await tx.reservation.updateMany({
          where: { id: reservation.id, status: 'ACTIVE' },
          data: { status: 'EXPIRED' },
        });
        if (changed.count !== 1) continue;
        if (reservation.unit && !['ISSUED', 'DISCARDED'].includes(reservation.unit.status)) {
          await tx.bloodUnit.update({
            where: { id: reservation.unit.id },
            data: {
              status: reservation.unit.expiryDate <= new Date() ? 'EXPIRED' : 'AVAILABLE',
              version: { increment: 1 },
            },
          });
        }
        await tx.unitEvent.create({
          data: {
            unitId: reservation.unitId,
            eventType: 'RESERVATION_CANCELLED',
            fromStatus: 'RESERVED',
            toStatus: 'AVAILABLE',
            reason: 'Reservation expired',
          },
        });
        count += 1;
      }
      return count;
    });
    if (processed > 0) await this.availability.invalidate();
    return { expired: processed };
  }

  async issue(dto: IssueUnitsDto, principal: AuthenticatedPrincipal) {
    if (!dto.reservationIds?.length && !dto.unitIds?.length) {
      throw new BadRequestException('Provide reservationIds or unitIds');
    }

    const reservations = await this.prisma.reservation.findMany({
      where: {
        status: 'ACTIVE',
        ...(dto.reservationIds ? { id: { in: dto.reservationIds } } : { unitId: { in: dto.unitIds } }),
      },
      include: { unit: { select: { id: true, facilityId: true, tenantId: true } } },
    });
    if (reservations.length === 0) throw new NotFoundException('No active reservations found');
    if (dto.reservationIds && reservations.length !== dto.reservationIds.length) {
      throw new NotFoundException('Some reservations are not active');
    }
    const facilityIds = Array.from(new Set(reservations.map((r) => r.unit.facilityId)));
    if (facilityIds.length !== 1) throw new BadRequestException('Issue units from one facility at a time');
    const facilityId = facilityIds[0];
    const tenantId = reservations[0].unit.tenantId;
    this.access.assertFacilityStaff(principal, facilityId);

    if (dto.hospitalId) {
      const hospital = await this.prisma.hospital.findUnique({ where: { id: dto.hospitalId } });
      if (!hospital) throw new BadRequestException('Unknown hospital');
    }

    const issuances = await this.prisma.withSerializableTenant(
      { tenantId, userId: principal.user.id },
      async (tx) => {
        const created: Array<{ id: string; unitId: string }> = [];
        for (const reservation of reservations) {
          await tx.$queryRaw`SELECT id FROM blood_units WHERE id = ${reservation.unitId} FOR UPDATE`;

          const current = await tx.reservation.findUnique({
            where: { id: reservation.id },
            include: { unit: true },
          });
          if (!current || current.status !== 'ACTIVE') throw new ConflictException('Reservation is no longer active');
          if (current.unit.status !== 'RESERVED') throw new ConflictException('Unit is not reserved');

          const issuance = await tx.issuance.create({
            data: {
              tenantId,
              unitId: current.unitId,
              reservationId: current.id,
              hospitalId: dto.hospitalId,
              issuedToReferenceEnc: this.encryption.encrypt(dto.issuedToReference),
              issuedByUserId: principal.user.id,
              externalCrossMatchRef: dto.externalCrossMatchRef,
              notes: dto.notes,
            },
          });

          await tx.bloodUnit.update({
            where: { id: current.unitId },
            data: { status: 'ISSUED', version: { increment: 1 } },
          });
          await tx.reservation.update({ where: { id: current.id }, data: { status: 'FULFILLED' } });
          await tx.unitEvent.create({
            data: {
              unitId: current.unitId,
              eventType: 'ISSUED',
              fromStatus: 'RESERVED',
              toStatus: 'ISSUED',
              actorUserId: principal.user.id,
              reason: dto.notes,
            },
          });

          if (dto.hospitalId) {
            await tx.hospitalStockUnit.create({
              data: { hospitalId: dto.hospitalId, unitId: current.unitId, issuanceId: issuance.id },
            });
          }

          if (current.emergencyRequestId) {
            const request = await tx.emergencyRequest.findUnique({
              where: { id: current.emergencyRequestId },
              select: { unitsRequired: true, fulfilledUnits: true, status: true },
            });
            if (request) {
              const fulfilled = request.fulfilledUnits + 1;
              const newStatus = fulfilled >= request.unitsRequired ? 'FULFILLED' : 'PARTIALLY_FULFILLED';
              await tx.emergencyRequest.update({
                where: { id: current.emergencyRequestId },
                data: {
                  fulfilledUnits: { increment: 1 },
                  status: newStatus,
                  closedAt: newStatus === 'FULFILLED' ? new Date() : null,
                },
              });
              await tx.emergencyRequestEvent.create({
                data: {
                  requestId: current.emergencyRequestId,
                  eventType: newStatus === 'FULFILLED' ? 'FULFILLED' : 'PARTIAL_ISSUED',
                  fromStatus: request.status,
                  toStatus: newStatus,
                  actorUserId: principal.user.id,
                  metadata: { unitId: current.unitId, issuanceId: issuance.id },
                },
              });
            }
          }

          created.push({ id: issuance.id, unitId: current.unitId });
        }
        return created;
      },
    );

    await this.availability.invalidate();
    await this.touchFacility(facilityId);
    this.realtime.emitToFacility(facilityId, 'inventory.issued', { issuances });
    await this.audit.log({
      tenantId,
      actorUserId: principal.user.id,
      action: 'UNITS_ISSUED',
      entityType: 'Issuance',
      entityId: issuances[0]?.id,
      after: {
        unitIds: issuances.map((i) => i.unitId),
        hospitalId: dto.hospitalId,
        externalCrossMatchRef: dto.externalCrossMatchRef,
      },
    });
    return { issuances };
  }

  async listReservations(query: ListReservationsQuery, principal: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const visible = await this.access.visibleFacilityIds(principal);

    const where: Prisma.ReservationWhereInput = {
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.facilityId
        ? { unit: { facilityId: query.facilityId } }
        : visible !== null
          ? { unit: { facilityId: { in: visible } } }
          : {}),
    };
    if (query.facilityId && visible !== null && !visible.includes(query.facilityId)) {
      throw new ForbiddenException('You cannot view this facility');
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.reservation.findMany({
        where,
        include: {
          unit: {
            select: {
              uniqueUnitId: true,
              bloodGroup: true,
              component: true,
              expiryDate: true,
              facility: { select: { id: true, name: true } },
            },
          },
          emergencyRequest: { select: { id: true, requestNumber: true, urgency: true, status: true } },
          reservedBy: { select: { fullName: true } },
          issuance: { select: { id: true, issuedAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
  }

  private isRetryable(error: unknown): boolean {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return ['P2034', 'P2002'].includes(error.code);
    }
    return error instanceof Error && /could not serialize|deadlock/i.test(error.message);
  }

  private async touchFacility(facilityId: string): Promise<void> {
    try {
      await this.prisma.bloodBank.update({
        where: { id: facilityId },
        data: { dataFreshnessAt: new Date() },
      });
    } catch {
      // Freshness is best-effort after the inventory mutation succeeded.
    }
  }
}
