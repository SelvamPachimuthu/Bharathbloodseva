import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BloodComponent, Prisma } from '@prisma/client';
import { BLOOD_COMPONENT_LABELS, BLOOD_GROUP_LABELS } from '@raktasetu/shared';
import { AccessService } from '../../common/access/access.service';
import { AuditService } from '../../common/audit/audit.service';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { AvailabilityService } from '../inventory/availability.service';
import { buildEligibilityWhere } from '../inventory/availability.rules';
import { ReservationService } from '../inventory/reservation.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CancelEmergencyRequestDto,
  ConfirmAvailabilityDto,
  CreateEmergencyRequestDto,
  DeclineAvailabilityDto,
  ListEmergencyRequestsQuery,
  VerifyEmergencyRequestDto,
} from './dto/emergency.dto';

const SLA_HOURS: Record<string, number> = { CRITICAL: 2, URGENT: 6, ROUTINE: 24 };
const TERMINAL_STATUSES = ['FULFILLED', 'UNFULFILLED', 'REJECTED', 'CANCELLED', 'EXPIRED'];

interface RequestForView {
  id: string;
  requestNumber: string;
  bloodGroup: string;
  component: string;
  unitsRequired: number;
  fulfilledUnits: number;
  urgency: string;
  status: string;
  cityId: string;
  pinCode: string | null;
  hospitalId: string | null;
  requesterUserId: string;
  patientNameEnc: string;
  contactPhoneEnc: string;
  clinicalNotesEnc: string | null;
  createdAt: Date;
  slaDueAt: Date | null;
  closedAt: Date | null;
  hospital?: { id: string; name: string } | null;
  city?: { name: string; districtId?: string } | null;
  responses?: Array<{
    id: string;
    facilityId: string;
    status: string;
    unitsConfirmed: number;
    respondedAt: Date | null;
    notes?: string | null;
    facility?: { id: string; name: string; phone: string; emergencyPhone: string | null };
  }>;
  events?: Array<{
    eventType: string;
    fromStatus: string | null;
    toStatus: string | null;
    notes: string | null;
    createdAt: Date;
    actorUserId: string | null;
  }>;
}

@Injectable()
export class EmergencyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly encryption: EncryptionService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeService,
    private readonly reservations: ReservationService,
    private readonly availability: AvailabilityService,
    private readonly config: ConfigService,
  ) {}

  // ── Create & read ──────────────────────────────────────────────────────
  async create(dto: CreateEmergencyRequestDto, principal: AuthenticatedPrincipal) {
    const city = await this.prisma.regionCity.findUnique({ where: { id: dto.cityId } });
    if (!city) throw new BadRequestException('Unknown city');

    let hospital: { id: string; name: string } | null = null;
    if (dto.hospitalId) {
      const found = await this.prisma.hospital.findUnique({ where: { id: dto.hospitalId } });
      if (!found) throw new BadRequestException('Unknown hospital');
      if (!this.access.isPlatformAdmin(principal) && !principal.memberships.some((m) => m.facilityId === found.id)) {
        throw new ForbiddenException('You are not authorized to represent this hospital');
      }
      hospital = { id: found.id, name: found.name };
    }

    const tenantId = await this.resolveTenant(principal);
    const requestNumber = await this.nextRequestNumber();
    const slaDueAt = new Date(Date.now() + (SLA_HOURS[dto.urgency] ?? 6) * 60 * 60 * 1000);

    const request = await this.prisma.withTenant(
      { tenantId, userId: principal.user.id },
      (tx) =>
        tx.emergencyRequest.create({
          data: {
            tenantId,
            requestNumber,
            requesterUserId: principal.user.id,
            requesterType: hospital ? 'HOSPITAL_REPRESENTATIVE' : 'PATIENT',
            hospitalId: hospital?.id,
            patientNameEnc: this.encryption.encrypt(dto.patientName)!,
            patientAge: dto.patientAge,
            patientGender: dto.patientGender,
            bloodGroup: dto.bloodGroup as never,
            component: dto.component as never,
            unitsRequired: dto.unitsRequired,
            urgency: dto.urgency as never,
            cityId: dto.cityId,
            pinCode: dto.pinCode,
            contactPhoneEnc: this.encryption.encrypt(dto.contactPhone)!,
            clinicalNotesEnc: this.encryption.encrypt(dto.clinicalNotes),
            supportingDocumentKey: dto.supportingDocumentKey,
            slaDueAt,
            events: {
              create: { eventType: 'SUBMITTED', toStatus: 'SUBMITTED', actorUserId: principal.user.id },
            },
          },
          include: { hospital: true, city: true },
        }),
    );

    await this.audit.log({
      tenantId,
      actorUserId: principal.user.id,
      action: 'EMERGENCY_REQUEST_SUBMITTED',
      entityType: 'EmergencyRequest',
      entityId: request.id,
      after: {
        requestNumber,
        bloodGroup: request.bloodGroup,
        component: request.component,
        unitsRequired: request.unitsRequired,
        urgency: request.urgency,
      },
    });
    await this.notifications.notify({
      userIds: [principal.user.id],
      tenantId,
      title: 'Emergency request submitted',
      body: `Request ${requestNumber} is pending verification. You will be notified when a blood bank confirms availability.`,
      channels: ['IN_APP', 'PUSH'],
      metadata: { type: 'EMERGENCY_REQUEST', requestId: request.id },
    });
    this.realtime.emitToTenant(tenantId, 'emergency.request.created', { requestId: request.id });

    return this.serialize(request as unknown as RequestForView, principal);
  }

  async list(query: ListEmergencyRequestsQuery, principal: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const filters: Prisma.EmergencyRequestWhereInput = {
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.cityId ? { cityId: query.cityId } : {}),
      ...(query.urgency ? { urgency: query.urgency as never } : {}),
      ...(query.bloodGroup ? { bloodGroup: query.bloodGroup as never } : {}),
      ...(query.q ? { requestNumber: { contains: query.q, mode: 'insensitive' } } : {}),
    };

    const visibility = this.access.isPlatformAdmin(principal)
      ? {}
      : { OR: await this.visibilityConditions(principal) };

    const where: Prisma.EmergencyRequestWhereInput = { AND: [filters, visibility] };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.emergencyRequest.findMany({
        where,
        include: {
          hospital: true,
          city: true,
          responses: { select: { facilityId: true, status: true, unitsConfirmed: true } },
        },
        orderBy: [{ urgency: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.emergencyRequest.count({ where }),
    ]);

    return {
      items: items.map((request) => this.serialize(request as unknown as RequestForView, principal)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    };
  }

  async get(id: string, principal: AuthenticatedPrincipal) {
    const request = await this.prisma.emergencyRequest.findUnique({
      where: { id },
      include: {
        hospital: true,
        city: true,
        responses: { include: { facility: true }, orderBy: { createdAt: 'asc' } },
        events: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!request) throw new NotFoundException('Emergency request not found');
    if (!this.canView(request, principal)) throw new NotFoundException('Emergency request not found');

    await this.audit.log({
      tenantId: request.tenantId,
      actorUserId: principal.user.id,
      action: 'EMERGENCY_REQUEST_VIEWED',
      entityType: 'EmergencyRequest',
      entityId: id,
      after: {
        patientDetailsVisible: this.canViewFullPatientData(request as unknown as RequestForView, principal),
      },
    });
    return this.serialize(request as unknown as RequestForView, principal, true);
  }

  // ── Verification & facility search ────────────────────────────────────
  async verify(id: string, dto: VerifyEmergencyRequestDto, principal: AuthenticatedPrincipal) {
    const request = await this.requireRequest(id);
    if (!(await this.canVerify(request, principal))) {
      throw new ForbiddenException('You cannot verify this request');
    }
    if (request.status !== 'SUBMITTED') throw new BadRequestException('Request is not awaiting verification');

    if (dto.decision === 'REJECTED') {
      await this.prisma.withTenant({ tenantId: request.tenantId, userId: principal.user.id }, async (tx) => {
        await tx.emergencyRequest.update({
          where: { id },
          data: { status: 'REJECTED', closedAt: new Date() },
        });
        await tx.emergencyRequestEvent.create({
          data: {
            requestId: id,
            eventType: 'REJECTED',
            fromStatus: 'SUBMITTED',
            toStatus: 'REJECTED',
            actorUserId: principal.user.id,
            notes: dto.notes,
          },
        });
      });
      await this.audit.log({
        tenantId: request.tenantId,
        actorUserId: principal.user.id,
        action: 'EMERGENCY_REQUEST_REJECTED',
        entityType: 'EmergencyRequest',
        entityId: id,
        after: { reason: dto.notes ?? null },
      });
      await this.notifications.notify({
        userIds: [request.requesterUserId],
        tenantId: request.tenantId,
        title: 'Emergency request needs attention',
        body: `Request ${request.requestNumber} could not be verified. ${dto.notes ?? ''}`.trim(),
        channels: ['IN_APP', 'PUSH'],
        metadata: { type: 'EMERGENCY_REQUEST', requestId: id },
      });
      return this.get(id, principal);
    }

    await this.prisma.withTenant({ tenantId: request.tenantId, userId: principal.user.id }, async (tx) => {
      const changed = await tx.emergencyRequest.updateMany({
        where: { id, status: 'SUBMITTED' },
        data: {
          status: 'VERIFIED',
          verifiedAt: new Date(),
          verifiedByUserId: principal.user.id,
          ...(dto.supportingDocumentKey ? { supportingDocumentKey: dto.supportingDocumentKey } : {}),
        },
      });
      if (changed.count !== 1) throw new BadRequestException('Request status changed');
      await tx.emergencyRequestEvent.create({
        data: {
          requestId: id,
          eventType: 'VERIFIED',
          fromStatus: 'SUBMITTED',
          toStatus: 'VERIFIED',
          actorUserId: principal.user.id,
          notes: dto.notes,
        },
      });
    });

    await this.audit.log({
      tenantId: request.tenantId,
      actorUserId: principal.user.id,
      action: 'EMERGENCY_REQUEST_VERIFIED',
      entityType: 'EmergencyRequest',
      entityId: id,
    });
    await this.dispatchSearch(id, principal);
    return this.get(id, principal);
  }

  async search(id: string, principal: AuthenticatedPrincipal) {
    const request = await this.requireRequest(id);
    if (!(await this.canVerify(request, principal))) throw new ForbiddenException('You cannot search for this request');
    return this.dispatchSearch(id, principal);
  }

  private async dispatchSearch(id: string, principal?: AuthenticatedPrincipal) {
    const request = await this.prisma.emergencyRequest.findUnique({
      where: { id },
      include: { city: true },
    });
    if (!request) throw new NotFoundException('Emergency request not found');
    if (!['VERIFIED', 'SEARCHING'].includes(request.status)) {
      throw new BadRequestException('Request must be verified before searching');
    }

    const baseWhere = {
      verificationStatus: 'VERIFIED' as const,
      isActive: true,
      cityId: request.cityId,
    };
    let facilities = await this.prisma.bloodBank.findMany({
      where: { ...baseWhere, services: { has: request.component as BloodComponent } },
      select: { id: true, name: true, tenantId: true, pinCode: true },
    });
    if (facilities.length === 0) {
      facilities = await this.prisma.bloodBank.findMany({
        where: baseWhere,
        select: { id: true, name: true, tenantId: true, pinCode: true },
      });
    }

    if (facilities.length === 0) {
      await this.prisma.emergencyRequestEvent.create({
        data: {
          requestId: id,
          eventType: 'NOTE',
          notes: 'No verified blood bank found in the request city',
          actorUserId: principal?.user.id,
        },
      });
      return { notifiedFacilities: 0, facilityIds: [] as string[] };
    }

    const facilityIds = facilities.map((f) => f.id);
    const grouped = await this.prisma.bloodUnit.groupBy({
      by: ['facilityId'],
      where: {
        ...buildEligibilityWhere({ bloodGroup: request.bloodGroup, component: request.component }),
        facilityId: { in: facilityIds },
      },
      _count: { _all: true },
    });
    const counts = new Map(grouped.map((g) => [g.facilityId, g._count._all]));

    await this.prisma.withTenant({ tenantId: request.tenantId, userId: principal?.user.id }, async (tx) => {
      await tx.facilityResponse.createMany({
        data: facilities.map((facility) => ({
          tenantId: facility.tenantId,
          requestId: id,
          facilityId: facility.id,
          status: 'NOTIFIED',
        })),
        skipDuplicates: true,
      });
      await tx.emergencyRequest.update({ where: { id }, data: { status: 'SEARCHING' } });
      await tx.emergencyRequestEvent.create({
        data: {
          requestId: id,
          eventType: 'SEARCH_STARTED',
          fromStatus: request.status,
          toStatus: 'SEARCHING',
          actorUserId: principal?.user.id,
          metadata: { facilities: facilities.length },
        },
      });
    });

    const staff = await this.prisma.membership.findMany({
      where: { facilityId: { in: facilityIds }, isActive: true },
      select: { userId: true, facilityId: true },
    });
    const staffByFacility = new Map<string, string[]>();
    for (const member of staff) {
      if (!member.facilityId) continue;
      const list = staffByFacility.get(member.facilityId) ?? [];
      list.push(member.userId);
      staffByFacility.set(member.facilityId, list);
    }

    const groupLabel = BLOOD_GROUP_LABELS[request.bloodGroup as keyof typeof BLOOD_GROUP_LABELS];
    const componentLabel = BLOOD_COMPONENT_LABELS[request.component as keyof typeof BLOOD_COMPONENT_LABELS];

    for (const facility of facilities) {
      const userIds = Array.from(new Set(staffByFacility.get(facility.id) ?? []));
      if (userIds.length === 0) continue;
      await this.notifications.notify({
        userIds,
        tenantId: facility.tenantId,
        title: `Emergency ${request.urgency.toLowerCase()} blood request`,
        body: `${request.requestNumber}: ${groupLabel} ${componentLabel} × ${request.unitsRequired} needed in ${request.city.name}. Eligible units at your facility: ${counts.get(facility.id) ?? 0}.`,
        channels: request.urgency === 'CRITICAL' ? ['PUSH', 'SMS'] : ['PUSH'],
        metadata: { type: 'EMERGENCY_REQUEST', requestId: id, facilityId: facility.id },
      });
      this.realtime.emitToFacility(facility.id, 'emergency.request.notified', {
        requestId: id,
        requestNumber: request.requestNumber,
        bloodGroup: request.bloodGroup,
        component: request.component,
        urgency: request.urgency,
        unitsRequired: request.unitsRequired,
      });
    }
    this.realtime.emitToRequest(id, 'emergency.request.status', { requestId: id, status: 'SEARCHING' });

    await this.audit.log({
      tenantId: request.tenantId,
      actorUserId: principal?.user.id ?? null,
      action: 'EMERGENCY_SEARCH_DISPATCHED',
      entityType: 'EmergencyRequest',
      entityId: id,
      after: { facilities: facilities.length },
    });

    return { notifiedFacilities: facilities.length, facilityIds };
  }

  // ── Facility responses ────────────────────────────────────────────────
  async confirmAvailability(
    requestId: string,
    facilityId: string,
    dto: ConfirmAvailabilityDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.access.assertFacilityStaff(principal, facilityId);
    const request = await this.requireRequest(requestId);
    if (TERMINAL_STATUSES.includes(request.status)) throw new BadRequestException('Request is closed');

    const response = await this.prisma.facilityResponse.findUnique({
      where: { requestId_facilityId: { requestId, facilityId } },
    });
    if (!response) throw new NotFoundException('Facility was not notified for this request');
    if (response.status === 'RESERVED') throw new BadRequestException('Availability already confirmed');

    const units = await this.prisma.bloodUnit.findMany({
      where: { id: { in: dto.unitIds } },
      select: { id: true, facilityId: true, bloodGroup: true, component: true },
    });
    if (units.length !== dto.unitIds.length) throw new NotFoundException('One or more units not found');
    for (const unit of units) {
      if (unit.facilityId !== facilityId) throw new ForbiddenException('Unit belongs to another facility');
      if (unit.bloodGroup !== request.bloodGroup || unit.component !== request.component) {
        throw new BadRequestException('Units must match the requested blood group and component');
      }
    }

    const reservation = await this.reservations.reserve(
      {
        unitIds: dto.unitIds,
        targetType: 'EMERGENCY_REQUEST',
        emergencyRequestId: requestId,
        hospitalId: request.hospitalId ?? undefined,
        ttlMinutes: 30,
        notes: dto.notes,
      },
      principal,
    );

    const facility = await this.prisma.bloodBank.findUnique({
      where: { id: facilityId },
      select: { id: true, name: true },
    });

    try {
      await this.prisma.withTenant({ tenantId: request.tenantId, userId: principal.user.id }, async (tx) => {
        await tx.facilityResponse.update({
          where: { id: response.id },
          data: {
            status: 'RESERVED',
            unitsConfirmed: units.length,
            respondedByUserId: principal.user.id,
            respondedAt: new Date(),
            reservationId: reservation.reservations[0]?.id,
            notes: dto.notes,
          },
        });

        const fromStatus = request.status;
        const toStatus = ['SUBMITTED', 'VERIFIED', 'SEARCHING'].includes(fromStatus) ? 'CONFIRMED' : fromStatus;
        if (toStatus !== fromStatus) {
          await tx.emergencyRequest.update({ where: { id: requestId }, data: { status: toStatus as never } });
        }
        await tx.emergencyRequestEvent.create({
          data: {
            requestId,
            eventType: 'FACILITY_CONFIRMED',
            fromStatus,
            toStatus,
            actorUserId: principal.user.id,
            metadata: { facilityId, units: units.length },
          },
        });
      });
    } catch (error) {
      // Compensate: never leave units held without a confirmed response.
      if (reservation.reservations[0]) {
        await this.reservations.cancel(reservation.reservations[0].id, principal, 'Compensation: confirmation failed');
      }
      throw error;
    }

    await this.notifications.notify({
      userIds: [request.requesterUserId],
      tenantId: request.tenantId,
      title: 'Blood availability confirmed',
      body: `${facility?.name ?? 'A blood bank'} reserved ${units.length} unit(s) for ${request.requestNumber}. Track the request in RaktaSetu.`,
      channels: ['IN_APP', 'PUSH', 'SMS'],
      metadata: { type: 'EMERGENCY_REQUEST', requestId },
    });
    this.realtime.emitToRequest(requestId, 'emergency.request.confirmed', {
      requestId,
      facilityId,
      units: units.length,
    });
    await this.audit.log({
      tenantId: request.tenantId,
      actorUserId: principal.user.id,
      action: 'EMERGENCY_FACILITY_CONFIRMED',
      entityType: 'EmergencyRequest',
      entityId: requestId,
      after: { facilityId, units: units.length },
    });

    return { requestId, facilityId, unitsConfirmed: units.length, reservation };
  }

  async declineAvailability(
    requestId: string,
    facilityId: string,
    dto: DeclineAvailabilityDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.access.assertFacilityStaff(principal, facilityId);
    const response = await this.prisma.facilityResponse.findUnique({
      where: { requestId_facilityId: { requestId, facilityId } },
    });
    if (!response) throw new NotFoundException('Facility was not notified for this request');
    if (response.status === 'RESERVED') throw new BadRequestException('Availability already confirmed');

    const updated = await this.prisma.withTenant({ tenantId: response.tenantId, userId: principal.user.id }, async (tx) => {
      const result = await tx.facilityResponse.update({
        where: { id: response.id },
        data: {
          status: 'UNAVAILABLE',
          respondedByUserId: principal.user.id,
          respondedAt: new Date(),
          notes: dto.reason,
        },
      });
      await tx.emergencyRequestEvent.create({
        data: {
          requestId,
          eventType: 'FACILITY_DECLINED',
          actorUserId: principal.user.id,
          notes: dto.reason,
          metadata: { facilityId },
        },
      });
      return result;
    });
    this.realtime.emitToRequest(requestId, 'emergency.request.facility-declined', { requestId, facilityId });
    return updated;
  }

  // ── Cancel & expire ───────────────────────────────────────────────────
  async cancel(id: string, dto: CancelEmergencyRequestDto, principal: AuthenticatedPrincipal) {
    const request = await this.requireRequest(id);
    if (TERMINAL_STATUSES.includes(request.status)) throw new BadRequestException('Request already closed');

    const allowed =
      this.access.isPlatformAdmin(principal) ||
      request.requesterUserId === principal.user.id ||
      (request.hospitalId && principal.memberships.some((m) => m.facilityId === request.hospitalId)) ||
      principal.memberships.some((m) => m.regionCityId === request.cityId);
    if (!allowed) throw new ForbiddenException('You cannot cancel this request');

    await this.prisma.withService(async (tx) => {
      const reservations = await tx.reservation.findMany({
        where: { emergencyRequestId: id, status: 'ACTIVE' },
        include: { unit: true },
      });
      for (const reservation of reservations) {
        await tx.reservation.update({ where: { id: reservation.id }, data: { status: 'CANCELLED' } });
        if (!['ISSUED', 'DISCARDED'].includes(reservation.unit.status)) {
          await tx.bloodUnit.update({
            where: { id: reservation.unitId },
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
            actorUserId: principal.user.id,
            reason: 'Emergency request cancelled',
          },
        });
      }
      await tx.emergencyRequest.update({
        where: { id },
        data: { status: 'CANCELLED', closedAt: new Date() },
      });
      await tx.facilityResponse.updateMany({
        where: { requestId: id, status: 'RESERVED' },
        data: { status: 'UNAVAILABLE', notes: 'Emergency request cancelled' },
      });
      await tx.emergencyRequestEvent.create({
        data: {
          requestId: id,
          eventType: 'CANCELLED',
          fromStatus: request.status,
          toStatus: 'CANCELLED',
          actorUserId: principal.user.id,
          notes: dto.reason,
        },
      });
    });

    await this.availability.invalidate();
    this.realtime.emitToRequest(id, 'emergency.request.cancelled', { requestId: id });
    await this.audit.log({
      tenantId: request.tenantId,
      actorUserId: principal.user.id,
      action: 'EMERGENCY_REQUEST_CANCELLED',
      entityType: 'EmergencyRequest',
      entityId: id,
      after: { reason: dto.reason ?? null },
    });
    return this.get(id, principal);
  }

  /** Worker job: expires unverified/searching requests past their SLA. */
  async expireRequests() {
    const result = await this.prisma.withService(async (tx) => {
      const requests = await tx.emergencyRequest.findMany({
        where: {
          status: { in: ['SUBMITTED', 'VERIFIED', 'SEARCHING'] },
          slaDueAt: { lt: new Date() },
        },
        take: 200,
      });
      let reservationsReleased = 0;
      for (const request of requests) {
        const reservations = await tx.reservation.findMany({
          where: { emergencyRequestId: request.id, status: 'ACTIVE' },
          include: { unit: true },
        });
        for (const reservation of reservations) {
          await tx.reservation.update({ where: { id: reservation.id }, data: { status: 'EXPIRED' } });
          if (!['ISSUED', 'DISCARDED'].includes(reservation.unit.status)) {
            await tx.bloodUnit.update({
              where: { id: reservation.unitId },
              data: {
                status: reservation.unit.expiryDate <= new Date() ? 'EXPIRED' : 'AVAILABLE',
                version: { increment: 1 },
              },
            });
          }
          reservationsReleased += 1;
        }
        await tx.emergencyRequest.update({
          where: { id: request.id },
          data: {
            status: reservations.length > 0 ? 'EXPIRED' : 'UNFULFILLED',
            closedAt: new Date(),
          },
        });
        await tx.emergencyRequestEvent.create({
          data: {
            requestId: request.id,
            eventType: reservations.length > 0 ? 'EXPIRED' : 'UNFULFILLED',
            fromStatus: request.status,
            toStatus: reservations.length > 0 ? 'EXPIRED' : 'UNFULFILLED',
            notes: 'SLA elapsed',
          },
        });
      }
      return { requests: requests.length, reservationsReleased };
    });
    if (result.requests > 0) await this.availability.invalidate();
    return result;
  }

  // ── Serialization & access ────────────────────────────────────────────
  private serialize(request: RequestForView, principal: AuthenticatedPrincipal, includeDetail = false) {
    const fullAccess = this.canViewFullPatientData(request, principal);
    const isFacilityResponder = (request.responses ?? []).some((r) =>
      principal.memberships.some((m) => m.facilityId === r.facilityId),
    );

    const patientName = this.encryption.decrypt(request.patientNameEnc);
    const contactPhone = this.encryption.decrypt(request.contactPhoneEnc);

    const base = {
      id: request.id,
      requestNumber: request.requestNumber,
      bloodGroup: request.bloodGroup,
      component: request.component,
      unitsRequired: request.unitsRequired,
      fulfilledUnits: request.fulfilledUnits,
      urgency: request.urgency,
      status: request.status,
      cityId: request.cityId,
      cityName: request.city?.name ?? null,
      pinCode: request.pinCode,
      isRequester: request.requesterUserId === principal.user.id,
      hospital: request.hospital ? { id: request.hospital.id, name: request.hospital.name } : null,
      createdAt: request.createdAt,
      slaDueAt: request.slaDueAt,
      closedAt: request.closedAt,
      responses: (request.responses ?? []).map((r) => ({
        id: r.id,
        facilityId: r.facilityId,
        facilityName: r.facility?.name ?? null,
        facilityPhone: fullAccess ? (r.facility?.emergencyPhone ?? r.facility?.phone ?? null) : null,
        status: r.status,
        unitsConfirmed: r.unitsConfirmed,
        respondedAt: r.respondedAt,
      })),
      events: includeDetail
        ? (request.events ?? []).map((e) => ({
            eventType: e.eventType,
            fromStatus: e.fromStatus,
            toStatus: e.toStatus,
            notes: e.notes,
            createdAt: e.createdAt,
          }))
        : undefined,
    };

    if (fullAccess) {
      return {
        ...base,
        patientName,
        patientAge: (request as unknown as { patientAge?: number | null }).patientAge ?? null,
        contactPhone,
        clinicalNotes: this.encryption.decrypt(request.clinicalNotesEnc),
        canViewPatientDetails: true,
      };
    }
    if (isFacilityResponder) {
      return {
        ...base,
        patientName: this.encryption.maskName(patientName),
        contactPhone: this.encryption.maskPhone(contactPhone),
        canViewPatientDetails: false,
      };
    }
    return { ...base, patientName: null, contactPhone: null, canViewPatientDetails: false };
  }

  private canViewFullPatientData(request: RequestForView, principal: AuthenticatedPrincipal): boolean {
    if (this.access.isPlatformAdmin(principal)) return true;
    if (request.requesterUserId === principal.user.id) return true;
    if (request.hospitalId && principal.memberships.some((m) => m.facilityId === request.hospitalId)) return true;
    return false;
  }

  private canView(request: RequestForView, principal: AuthenticatedPrincipal): boolean {
    if (this.access.isPlatformAdmin(principal)) return true;
    if (this.canViewFullPatientData(request, principal)) return true;
    if (principal.memberships.some((m) => m.regionCityId === request.cityId)) return true;
    if (
      request.city?.districtId &&
      principal.memberships.some((m) => m.regionDistrictId === request.city?.districtId)
    ) {
      return true;
    }
    const facilities = principal.memberships.map((m) => m.facilityId).filter(Boolean);
    return (request.responses ?? []).some((r) => facilities.includes(r.facilityId));
  }

  private async canVerify(request: { hospitalId: string | null; cityId: string }, principal: AuthenticatedPrincipal) {
    if (this.access.isPlatformAdmin(principal)) return true;
    if (request.hospitalId && principal.memberships.some((m) => m.facilityId === request.hospitalId)) return true;
    try {
      await this.access.assertRegionAccess(principal, request.cityId);
      return true;
    } catch {
      return false;
    }
  }

  private async visibilityConditions(principal: AuthenticatedPrincipal): Promise<Prisma.EmergencyRequestWhereInput[]> {
    const conditions: Prisma.EmergencyRequestWhereInput[] = [{ requesterUserId: principal.user.id }];
    const facilityIds = principal.memberships.map((m) => m.facilityId).filter(Boolean) as string[];
    if (facilityIds.length) {
      conditions.push({ hospitalId: { in: facilityIds } });
      conditions.push({ responses: { some: { facilityId: { in: facilityIds } } } });
    }
    const cityIds = new Set<string>();
    for (const membership of principal.memberships) {
      if (membership.regionCityId) cityIds.add(membership.regionCityId);
      if (membership.regionDistrictId) {
        const cities = await this.prisma.regionCity.findMany({
          where: { districtId: membership.regionDistrictId },
          select: { id: true },
        });
        for (const city of cities) cityIds.add(city.id);
      }
    }
    if (cityIds.size) conditions.push({ cityId: { in: Array.from(cityIds) } });
    return conditions;
  }

  private async requireRequest(id: string) {
    const request = await this.prisma.emergencyRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException('Emergency request not found');
    return request;
  }

  private async resolveTenant(principal: AuthenticatedPrincipal): Promise<string> {
    if (principal.activeTenantId) return principal.activeTenantId;
    const slug = this.config.get<string>('PUBLIC_TENANT_SLUG') ?? 'raktasetu-public';
    return this.prisma.withService(async (tx) => {
      const tenant = await tx.tenant.upsert({
        where: { slug },
        update: {},
        create: { centralTenantId: `central-${slug}`, name: 'RaktaSetu Public Access', slug },
      });
      return tenant.id;
    });
  }

  private async nextRequestNumber(): Promise<string> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ nextval: bigint }>>`SELECT nextval('emergency_request_number_seq') AS nextval`;
      return `RS-EMG-${rows[0].nextval.toString().padStart(6, '0')}`;
    } catch {
      return `RS-EMG-${Date.now().toString(36).toUpperCase()}`;
    }
  }
}
