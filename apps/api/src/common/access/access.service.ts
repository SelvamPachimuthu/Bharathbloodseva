import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { TenantContext } from '../prisma/prisma.service';

/**
 * Facility- and region-scoped authorization helpers. Permission checks happen
 * in the guard; this service answers "may this principal touch THIS record?".
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  isPlatformAdmin(principal: AuthenticatedPrincipal): boolean {
    return (
      principal.roles.includes('SUPER_ADMIN') ||
      principal.roles.includes('PLATFORM_ADMIN') ||
      principal.permissions.includes('facility:verify')
    );
  }

  facilityIds(principal: AuthenticatedPrincipal): string[] {
    return Array.from(new Set(principal.memberships.map((m) => m.facilityId).filter(Boolean) as string[]));
  }

  assertFacilityStaff(principal: AuthenticatedPrincipal, facilityId: string): void {
    if (this.isPlatformAdmin(principal)) return;
    const member = principal.memberships.some((m) => m.facilityId === facilityId);
    if (!member) throw new ForbiddenException('You are not authorized for this facility');
  }

  assertAnyFacilityStaff(principal: AuthenticatedPrincipal): string[] {
    const ids = this.facilityIds(principal);
    if (!this.isPlatformAdmin(principal) && ids.length === 0) {
      throw new ForbiddenException('No facility membership');
    }
    return ids;
  }

  async assertRegionAccess(principal: AuthenticatedPrincipal, cityId: string): Promise<void> {
    if (this.isPlatformAdmin(principal)) return;
    const city = await this.prisma.regionCity.findUnique({ where: { id: cityId }, select: { districtId: true } });
    const allowed = principal.memberships.some(
      (m) =>
        (m.regionCityId && m.regionCityId === cityId) ||
        (m.regionDistrictId && city && m.regionDistrictId === city.districtId),
    );
    if (!allowed) throw new ForbiddenException('Outside your administrative region');
  }

  /** RLS context for the current principal (region admins carry region ids). */
  rlsContext(principal: AuthenticatedPrincipal, extra: Partial<TenantContext> = {}): TenantContext {
    const regionMembership = principal.memberships.find((m) => m.regionCityId || m.regionDistrictId);
    return {
      tenantId: principal.activeTenantId,
      userId: principal.user.id,
      regionCityId: regionMembership?.regionCityId ?? undefined,
      regionDistrictId: regionMembership?.regionDistrictId ?? undefined,
      ...extra,
    };
  }

  /**
   * Facility ids the principal may read: their facilities plus facilities in
   * their administrative region. `null` means unrestricted (platform admin).
   */
  async visibleFacilityIds(principal: AuthenticatedPrincipal): Promise<string[] | null> {
    if (this.isPlatformAdmin(principal)) return null;
    const ids = new Set(this.facilityIds(principal));
    const regionConditions = principal.memberships
      .filter((m) => m.regionCityId || m.regionDistrictId)
      .map((m) =>
        m.regionCityId ? { cityId: m.regionCityId } : { city: { districtId: m.regionDistrictId as string } },
      );
    if (regionConditions.length > 0) {
      const facilities = await this.prisma.bloodBank.findMany({
        where: { OR: regionConditions },
        select: { id: true },
      });
      for (const facility of facilities) ids.add(facility.id);
    }
    return Array.from(ids);
  }
}
