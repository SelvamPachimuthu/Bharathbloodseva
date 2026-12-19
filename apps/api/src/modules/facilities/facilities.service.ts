import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BloodComponent, HospitalType, Prisma } from '@prisma/client';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { uniqueSlug } from '../../common/utils/slug';
import {
  ListFacilitiesQuery,
  RegisterBloodBankDto,
  RegisterHospitalDto,
  UpdateBloodBankDto,
  UpdateHospitalDto,
  VerifyFacilityDto,
} from './dto/facility.dto';

const HOUR = 60 * 60 * 1000;

export type FreshnessStatus = 'FRESH' | 'AGING' | 'STALE' | 'UNKNOWN';

export function freshnessStatus(date: Date | null | undefined, now = new Date()): FreshnessStatus {
  if (!date) return 'UNKNOWN';
  const age = now.getTime() - date.getTime();
  if (age <= 24 * HOUR) return 'FRESH';
  if (age <= 72 * HOUR) return 'AGING';
  return 'STALE';
}

function paginate<T>(items: T[], total: number, page: number, pageSize: number) {
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
}

interface LocationFilterShape {
  cityId?: string;
  pinCode?: string;
  name?: { contains: string; mode: 'insensitive' };
  city?: { districtId?: string; district?: { stateId?: string } };
}

@Injectable()
export class FacilitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Blood banks ────────────────────────────────────────────────────────
  async listBloodBanks(query: ListFacilitiesQuery, principal?: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const canVerify = principal?.permissions.includes('facility:verify') ?? false;
    const ownedIds = (principal?.memberships.map((m) => m.facilityId).filter(Boolean) as string[]) ?? [];

    const where: Prisma.BloodBankWhereInput = {
      AND: [
        this.locationFilter(query),
        canVerify
          ? {}
          : {
              OR: [
                { verificationStatus: 'VERIFIED', isActive: true },
                ...(ownedIds.length ? [{ id: { in: ownedIds } }] : []),
              ],
            },
        canVerify && query.verificationStatus
          ? { verificationStatus: query.verificationStatus as never }
          : {},
      ],
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.bloodBank.findMany({
        where,
        include: { city: { include: { district: { include: { state: true } } } } },
        orderBy: [{ verificationStatus: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.bloodBank.count({ where }),
    ]);

    return paginate(
      items.map((bank) => ({ ...bank, freshnessStatus: freshnessStatus(bank.dataFreshnessAt) })),
      total,
      page,
      pageSize,
    );
  }

  async getBloodBank(id: string, principal?: AuthenticatedPrincipal) {
    const bank = await this.prisma.bloodBank.findUnique({
      where: { id },
      include: { city: { include: { district: { include: { state: true } } } } },
    });
    if (!bank) throw new NotFoundException('Blood bank not found');
    if (!this.canViewFacility(bank.verificationStatus, bank.id, principal)) {
      throw new NotFoundException('Blood bank not found');
    }
    return { ...bank, freshnessStatus: freshnessStatus(bank.dataFreshnessAt) };
  }

  async registerBloodBank(dto: RegisterBloodBankDto, principal: AuthenticatedPrincipal) {
    const tenantId = this.requireTenant(principal);
    await this.requireCity(dto.cityId);

    const bank = await this.prisma.$transaction(async (tx) => {
      const created = await tx.bloodBank.create({
        data: {
          tenantId,
          name: dto.name,
          slug: uniqueSlug(dto.name),
          registrationNumber: dto.registrationNumber,
          licenseNumber: dto.licenseNumber,
          licenseExpiry: dto.licenseExpiry ? new Date(dto.licenseExpiry) : null,
          ownerUserId: principal.user.id,
          cityId: dto.cityId,
          pinCode: dto.pinCode,
          addressLine: dto.addressLine,
          latitude: dto.latitude,
          longitude: dto.longitude,
          phone: dto.phone,
          emergencyPhone: dto.emergencyPhone,
          email: dto.email,
          website: dto.website,
          operatingHours: dto.operatingHours,
          services: (dto.services ?? []) as BloodComponent[],
          verificationStatus: 'PENDING',
        },
      });

      const membership = await tx.membership.findFirst({
        where: { tenantId, userId: principal.user.id, role: 'BLOOD_BANK_OWNER', facilityId: created.id },
      });
      if (!membership) {
        await tx.membership.create({
          data: {
            tenantId,
            userId: principal.user.id,
            role: 'BLOOD_BANK_OWNER',
            scope: 'BLOOD_BANK',
            facilityId: created.id,
          },
        });
      }
      return created;
    });

    await this.audit.log({
      tenantId,
      actorUserId: principal.user.id,
      action: 'BLOOD_BANK_REGISTERED',
      entityType: 'BloodBank',
      entityId: bank.id,
      after: { name: bank.name, registrationNumber: bank.registrationNumber },
    });
    return bank;
  }

  async updateBloodBank(id: string, dto: UpdateBloodBankDto, principal: AuthenticatedPrincipal) {
    const bank = await this.prisma.bloodBank.findUnique({ where: { id } });
    if (!bank) throw new NotFoundException('Blood bank not found');
    this.assertCanManageFacility(id, principal);

    const updated = await this.prisma.bloodBank.update({
      where: { id },
      data: {
        name: dto.name,
        licenseNumber: dto.licenseNumber,
        licenseExpiry: dto.licenseExpiry ? new Date(dto.licenseExpiry) : undefined,
        cityId: dto.cityId,
        pinCode: dto.pinCode,
        addressLine: dto.addressLine,
        latitude: dto.latitude,
        longitude: dto.longitude,
        phone: dto.phone,
        emergencyPhone: dto.emergencyPhone,
        email: dto.email,
        website: dto.website,
        operatingHours: dto.operatingHours,
        services: dto.services as BloodComponent[] | undefined,
      },
    });

    await this.audit.log({
      tenantId: bank.tenantId,
      actorUserId: principal.user.id,
      action: 'BLOOD_BANK_UPDATED',
      entityType: 'BloodBank',
      entityId: id,
      before: { name: bank.name, phone: bank.phone, services: bank.services },
      after: { name: updated.name, phone: updated.phone, services: updated.services },
    });
    return updated;
  }

  async verifyBloodBank(id: string, dto: VerifyFacilityDto, principal: AuthenticatedPrincipal) {
    const bank = await this.prisma.bloodBank.findUnique({ where: { id } });
    if (!bank) throw new NotFoundException('Blood bank not found');

    const updated = await this.prisma.bloodBank.update({
      where: { id },
      data: {
        verificationStatus: dto.decision,
        verifiedAt: dto.decision === 'VERIFIED' ? new Date() : null,
        verifiedByUserId: principal.user.id,
        rejectionReason: dto.decision === 'VERIFIED' ? null : (dto.reason ?? null),
        isActive: dto.decision !== 'SUSPENDED',
      },
    });

    await this.audit.log({
      tenantId: bank.tenantId,
      actorUserId: principal.user.id,
      action: `BLOOD_BANK_${dto.decision}`,
      entityType: 'BloodBank',
      entityId: id,
      before: { verificationStatus: bank.verificationStatus },
      after: { verificationStatus: updated.verificationStatus, reason: dto.reason ?? null },
    });
    return updated;
  }

  // ── Hospitals ──────────────────────────────────────────────────────────
  async listHospitals(query: ListFacilitiesQuery, principal?: AuthenticatedPrincipal) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const canVerify = principal?.permissions.includes('facility:verify') ?? false;
    const ownedIds = (principal?.memberships.map((m) => m.facilityId).filter(Boolean) as string[]) ?? [];

    const where: Prisma.HospitalWhereInput = {
      AND: [
        this.locationFilter(query),
        canVerify
          ? {}
          : {
              OR: [
                { verificationStatus: 'VERIFIED', isActive: true },
                ...(ownedIds.length ? [{ id: { in: ownedIds } }] : []),
              ],
            },
        canVerify && query.verificationStatus
          ? { verificationStatus: query.verificationStatus as never }
          : {},
      ],
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.hospital.findMany({
        where,
        include: { city: { include: { district: { include: { state: true } } } } },
        orderBy: [{ verificationStatus: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.hospital.count({ where }),
    ]);
    return paginate(items, total, page, pageSize);
  }

  async getHospital(id: string, principal?: AuthenticatedPrincipal) {
    const hospital = await this.prisma.hospital.findUnique({
      where: { id },
      include: { city: { include: { district: { include: { state: true } } } } },
    });
    if (!hospital) throw new NotFoundException('Hospital not found');
    if (!this.canViewFacility(hospital.verificationStatus, hospital.id, principal)) {
      throw new NotFoundException('Hospital not found');
    }
    return hospital;
  }

  async registerHospital(dto: RegisterHospitalDto, principal: AuthenticatedPrincipal) {
    const tenantId = this.requireTenant(principal);
    await this.requireCity(dto.cityId);

    const hospital = await this.prisma.$transaction(async (tx) => {
      const created = await tx.hospital.create({
        data: {
          tenantId,
          name: dto.name,
          slug: uniqueSlug(dto.name),
          registrationNumber: dto.registrationNumber,
          type: dto.type as HospitalType,
          ownerUserId: principal.user.id,
          cityId: dto.cityId,
          pinCode: dto.pinCode,
          addressLine: dto.addressLine,
          latitude: dto.latitude,
          longitude: dto.longitude,
          phone: dto.phone,
          email: dto.email,
          website: dto.website,
          hasBloodStorage: dto.hasBloodStorage ?? false,
          beds: dto.beds,
        },
      });
      const membership = await tx.membership.findFirst({
        where: { tenantId, userId: principal.user.id, role: 'HOSPITAL_ADMIN', facilityId: created.id },
      });
      if (!membership) {
        await tx.membership.create({
          data: {
            tenantId,
            userId: principal.user.id,
            role: 'HOSPITAL_ADMIN',
            scope: 'HOSPITAL',
            facilityId: created.id,
          },
        });
      }
      return created;
    });

    await this.audit.log({
      tenantId,
      actorUserId: principal.user.id,
      action: 'HOSPITAL_REGISTERED',
      entityType: 'Hospital',
      entityId: hospital.id,
      after: { name: hospital.name, registrationNumber: hospital.registrationNumber },
    });
    return hospital;
  }

  async updateHospital(id: string, dto: UpdateHospitalDto, principal: AuthenticatedPrincipal) {
    const hospital = await this.prisma.hospital.findUnique({ where: { id } });
    if (!hospital) throw new NotFoundException('Hospital not found');
    this.assertCanManageFacility(id, principal);

    const updated = await this.prisma.hospital.update({
      where: { id },
      data: {
        name: dto.name,
        cityId: dto.cityId,
        pinCode: dto.pinCode,
        addressLine: dto.addressLine,
        latitude: dto.latitude,
        longitude: dto.longitude,
        phone: dto.phone,
        email: dto.email,
        website: dto.website,
        hasBloodStorage: dto.hasBloodStorage,
        beds: dto.beds,
      },
    });
    await this.audit.log({
      tenantId: hospital.tenantId,
      actorUserId: principal.user.id,
      action: 'HOSPITAL_UPDATED',
      entityType: 'Hospital',
      entityId: id,
      before: { name: hospital.name, phone: hospital.phone },
      after: { name: updated.name, phone: updated.phone },
    });
    return updated;
  }

  async verifyHospital(id: string, dto: VerifyFacilityDto, principal: AuthenticatedPrincipal) {
    const hospital = await this.prisma.hospital.findUnique({ where: { id } });
    if (!hospital) throw new NotFoundException('Hospital not found');
    const updated = await this.prisma.hospital.update({
      where: { id },
      data: {
        verificationStatus: dto.decision,
        verifiedAt: dto.decision === 'VERIFIED' ? new Date() : null,
        verifiedByUserId: principal.user.id,
        rejectionReason: dto.decision === 'VERIFIED' ? null : (dto.reason ?? null),
        isActive: dto.decision !== 'SUSPENDED',
      },
    });
    await this.audit.log({
      tenantId: hospital.tenantId,
      actorUserId: principal.user.id,
      action: `HOSPITAL_${dto.decision}`,
      entityType: 'Hospital',
      entityId: id,
      before: { verificationStatus: hospital.verificationStatus },
      after: { verificationStatus: updated.verificationStatus, reason: dto.reason ?? null },
    });
    return updated;
  }

  // ── Helpers ────────────────────────────────────────────────────────────
  private locationFilter(query: ListFacilitiesQuery): LocationFilterShape {
    const filter: LocationFilterShape = {};
    if (query.cityId) filter.cityId = query.cityId;
    if (query.pinCode) filter.pinCode = query.pinCode;
    if (query.q) filter.name = { contains: query.q, mode: 'insensitive' };
    const city: NonNullable<LocationFilterShape['city']> = {};
    if (query.districtId) city.districtId = query.districtId;
    if (query.stateId) city.district = { stateId: query.stateId };
    if (Object.keys(city).length) filter.city = city;
    return filter;
  }

  private canViewFacility(
    verificationStatus: string,
    facilityId: string,
    principal?: AuthenticatedPrincipal,
  ): boolean {
    if (verificationStatus === 'VERIFIED') return true;
    if (!principal) return false;
    if (principal.permissions.includes('facility:verify')) return true;
    return principal.memberships.some((m) => m.facilityId === facilityId);
  }

  private assertCanManageFacility(facilityId: string, principal: AuthenticatedPrincipal) {
    if (principal.permissions.includes('facility:verify')) return;
    const manages = principal.memberships.some(
      (m) =>
        m.facilityId === facilityId &&
        ['BLOOD_BANK_OWNER', 'BLOOD_BANK_MANAGER', 'HOSPITAL_ADMIN'].includes(m.role),
    );
    if (!manages) throw new ForbiddenException('You do not manage this facility');
  }

  private requireTenant(principal: AuthenticatedPrincipal): string {
    if (!principal.activeTenantId) throw new BadRequestException('No active tenant for this user');
    return principal.activeTenantId;
  }

  private async requireCity(cityId: string) {
    const city = await this.prisma.regionCity.findUnique({ where: { id: cityId } });
    if (!city) throw new BadRequestException('Unknown city');
    return city;
  }
}
