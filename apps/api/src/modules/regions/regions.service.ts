import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class RegionsService {
  constructor(private readonly prisma: PrismaService) {}

  states() {
    return this.prisma.regionState.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { districts: true } } },
    });
  }

  districts(stateId: string) {
    return this.prisma.regionDistrict.findMany({
      where: { stateId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { cities: true } } },
    });
  }

  cities(districtId?: string, query?: string) {
    return this.prisma.regionCity.findMany({
      where: {
        isActive: true,
        ...(districtId ? { districtId } : {}),
        ...(query ? { name: { contains: query, mode: 'insensitive' } } : {}),
      },
      orderBy: { name: 'asc' },
      take: 100,
      include: { district: { include: { state: true } } },
    });
  }

  async pinCode(code: string) {
    const pin = await this.prisma.pinCode.findFirst({
      where: { code },
      include: { city: { include: { district: { include: { state: true } } } } },
    });
    if (!pin) throw new NotFoundException(`PIN code ${code} not found`);
    return pin;
  }

  async createCity(input: { districtId: string; name: string; latitude?: number; longitude?: number }) {
    const slugBase = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const existing = await this.prisma.regionCity.findUnique({ where: { slug: slugBase } });
    return this.prisma.regionCity.create({
      data: {
        districtId: input.districtId,
        name: input.name,
        slug: existing ? `${slugBase}-${Date.now().toString(36)}` : slugBase,
        latitude: input.latitude,
        longitude: input.longitude,
      },
    });
  }

  updateCity(id: string, input: { name?: string; isActive?: boolean; latitude?: number; longitude?: number }) {
    return this.prisma.regionCity.update({ where: { id }, data: input });
  }

  createPinCode(input: { code: string; cityId: string }) {
    return this.prisma.pinCode.create({ data: input });
  }
}
