import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BloodComponent, BloodGroup } from '@prisma/client';
import { AccessService } from '../../common/access/access.service';
import { AuditService } from '../../common/audit/audit.service';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { addDays } from '../../common/utils/slug';
import { ConsentDto, RecordDonationDto, RegisterDonorDto, UpdateDonorDto } from './dto/donor.dto';

const CONSENT_SCOPES = ['EMERGENCY_CONTACT', 'DONATION_HISTORY', 'RESEARCH', 'MARKETING'] as const;
/** Operational earliest-next-window; final eligibility is decided by facility staff. */
const DONATION_INTERVAL_DAYS = 90;

@Injectable()
export class DonorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly encryption: EncryptionService,
  ) {}

  async register(userId: string, dto: RegisterDonorDto) {
    const existing = await this.prisma.donorProfile.findUnique({ where: { userId } });
    const profile = await this.prisma.donorProfile.upsert({
      where: { userId },
      update: {
        bloodGroup: dto.bloodGroup as BloodGroup,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        weightKg: dto.weightKg,
        cityId: dto.cityId,
        pinCode: dto.pinCode,
        ...(dto.emergencyContactable !== undefined ? { emergencyContactable: dto.emergencyContactable } : {}),
      },
      create: {
        userId,
        bloodGroup: dto.bloodGroup as BloodGroup,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        weightKg: dto.weightKg,
        cityId: dto.cityId,
        pinCode: dto.pinCode,
        emergencyContactable: dto.emergencyContactable ?? false,
      },
    });

    if (!existing) {
      // Explicit, recorded consent defaults: everything off except history.
      await this.prisma.donorConsentEvent.createMany({
        data: [
          { donorId: profile.id, scope: 'EMERGENCY_CONTACT', action: 'REVOKED' },
          { donorId: profile.id, scope: 'DONATION_HISTORY', action: 'GRANTED' },
          { donorId: profile.id, scope: 'RESEARCH', action: 'REVOKED' },
          { donorId: profile.id, scope: 'MARKETING', action: 'REVOKED' },
        ],
      });
    }
    return profile;
  }

  async getMyProfile(userId: string) {
    const profile = await this.prisma.donorProfile.findUnique({
      where: { userId },
      include: {
        city: { include: { district: { include: { state: true } } } },
        donations: {
          include: { facility: { select: { id: true, name: true, city: { select: { name: true } } } } },
          orderBy: { donatedAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!profile) throw new NotFoundException('Donor profile not found. Register as a donor first.');
    return { ...profile, consents: await this.latestConsents(profile.id) };
  }

  async updateMyProfile(userId: string, dto: UpdateDonorDto) {
    const profile = await this.prisma.donorProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Donor profile not found');
    return this.prisma.donorProfile.update({
      where: { userId },
      data: {
        bloodGroup: dto.bloodGroup as BloodGroup | undefined,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        gender: dto.gender,
        weightKg: dto.weightKg,
        cityId: dto.cityId,
        pinCode: dto.pinCode,
        medicalNotesEnc:
          dto.medicalNotes !== undefined ? this.encryption.encrypt(dto.medicalNotes) : undefined,
      },
    });
  }

  async latestConsents(donorId: string) {
    const events = await this.prisma.donorConsentEvent.findMany({
      where: { donorId },
      orderBy: { createdAt: 'desc' },
    });
    const latest = new Map<string, (typeof events)[number]>();
    for (const event of events) if (!latest.has(event.scope)) latest.set(event.scope, event);
    return CONSENT_SCOPES.map((scope) => ({
      scope,
      granted: latest.get(scope)?.action === 'GRANTED',
      updatedAt: latest.get(scope)?.createdAt ?? null,
    }));
  }

  async recordConsent(userId: string, dto: ConsentDto, ipAddress?: string, userAgent?: string) {
    const profile = await this.prisma.donorProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Donor profile not found');

    const event = await this.prisma.$transaction(async (tx) => {
      const created = await tx.donorConsentEvent.create({
        data: {
          donorId: profile.id,
          scope: dto.scope as never,
          action: dto.action,
          ipAddress,
          userAgent,
        },
      });
      if (dto.scope === 'EMERGENCY_CONTACT') {
        await tx.donorProfile.update({
          where: { id: profile.id },
          data: { emergencyContactable: dto.action === 'GRANTED' },
        });
      }
      return created;
    });

    await this.audit.log({
      tenantId: null,
      actorUserId: userId,
      action: 'DONOR_CONSENT_RECORDED',
      entityType: 'DonorConsentEvent',
      entityId: event.id,
      after: { scope: dto.scope, action: dto.action },
    });
    return { scope: dto.scope, action: dto.action, recordedAt: event.createdAt };
  }

  async donationHistory(userId: string) {
    const profile = await this.prisma.donorProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Donor profile not found');
    return this.prisma.donation.findMany({
      where: { donorId: profile.id },
      include: { facility: { select: { id: true, name: true, city: { select: { name: true } } } } },
      orderBy: { donatedAt: 'desc' },
    });
  }

  /**
   * Staff-facing donor lookup. Contact details are returned only when the
   * donor granted EMERGENCY_CONTACT consent; otherwise the record is minimal.
   */
  async getDonorForStaff(donorId: string, principal: AuthenticatedPrincipal) {
    const donor = await this.prisma.donorProfile.findUnique({
      where: { id: donorId },
      include: { user: { select: { id: true, fullName: true, phone: true, email: true } } },
    });
    if (!donor) throw new NotFoundException('Donor not found');

    if (!this.access.isPlatformAdmin(principal)) {
      const facilityStaff = principal.memberships.some((m) => m.facilityId);
      if (!facilityStaff) throw new ForbiddenException('Not authorized');
    }

    const consents = await this.latestConsents(donor.id);
    const emergencyConsent = consents.find((c) => c.scope === 'EMERGENCY_CONTACT')?.granted ?? false;
    return {
      id: donor.id,
      bloodGroup: donor.bloodGroup,
      cityId: donor.cityId,
      isEligible: donor.isEligible,
      lastDonationAt: donor.lastDonationAt,
      emergencyContactable: emergencyConsent,
      contact: emergencyConsent
        ? { fullName: donor.user.fullName, phone: donor.user.phone, email: donor.user.email }
        : { fullName: donor.user.fullName, phone: null, email: null },
    };
  }

  /** Records a donation at a facility and refreshes donor history fields. */
  async recordDonation(donorId: string, dto: RecordDonationDto, principal: AuthenticatedPrincipal) {
    this.access.assertFacilityStaff(principal, dto.facilityId);
    const facility = await this.prisma.bloodBank.findUnique({ where: { id: dto.facilityId } });
    if (!facility) throw new BadRequestException('Unknown facility');
    const donor = await this.prisma.donorProfile.findUnique({ where: { id: donorId } });
    if (!donor) throw new NotFoundException('Donor not found');

    const donatedAt = new Date(dto.donatedAt);
    const donation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.donation.create({
        data: {
          tenantId: facility.tenantId,
          facilityId: dto.facilityId,
          donorId,
          bloodGroup: dto.bloodGroup as BloodGroup,
          component: dto.component as BloodComponent,
          volumeMl: dto.volumeMl ?? 450,
          donatedAt,
          collectionStaffId: principal.user.id,
          notes: dto.notes,
          status: 'COMPLETED',
        },
      });
      await tx.donorProfile.update({
        where: { id: donorId },
        data: {
          lastDonationAt: donatedAt,
          nextEligibleAt: addDays(donatedAt, DONATION_INTERVAL_DAYS),
          totalDonations: { increment: 1 },
        },
      });
      return created;
    });

    await this.audit.log({
      tenantId: facility.tenantId,
      actorUserId: principal.user.id,
      action: 'DONATION_RECORDED',
      entityType: 'Donation',
      entityId: donation.id,
      after: { donorId, facilityId: dto.facilityId, bloodGroup: dto.bloodGroup, component: dto.component },
    });
    return donation;
  }

  /** Data-portability export for the donor (JSON download). */
  async exportMyData(userId: string) {
    const profile = await this.getMyProfile(userId);
    const consents = await this.prisma.donorConsentEvent.findMany({
      where: { donorId: profile.id },
      orderBy: { createdAt: 'asc' },
    });
    return {
      exportedAt: new Date().toISOString(),
      profile: {
        bloodGroup: profile.bloodGroup,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
        cityId: profile.cityId,
        totalDonations: profile.totalDonations,
        lastDonationAt: profile.lastDonationAt,
      },
      consents,
      donations: profile.donations,
    };
  }
}
