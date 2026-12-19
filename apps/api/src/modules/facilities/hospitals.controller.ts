import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { Public } from '../../common/auth/decorators/public.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import {
  ListFacilitiesQuery,
  RegisterHospitalDto,
  UpdateHospitalDto,
  VerifyFacilityDto,
} from './dto/facility.dto';
import { FacilitiesService } from './facilities.service';

@ApiTags('hospitals')
@Controller('hospitals')
export class HospitalsController {
  constructor(private readonly facilities: FacilitiesService) {}

  @Public()
  @Get()
  list(@Query() query: ListFacilitiesQuery, @CurrentUser() principal?: AuthenticatedPrincipal) {
    return this.facilities.listHospitals(query, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:manage')
  @Post()
  register(@Body() dto: RegisterHospitalDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.facilities.registerHospital(dto, principal);
  }

  @Public()
  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() principal?: AuthenticatedPrincipal) {
    return this.facilities.getHospital(id, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:manage')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateHospitalDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.facilities.updateHospital(id, dto, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:verify')
  @Post(':id/verify')
  verify(
    @Param('id') id: string,
    @Body() dto: VerifyFacilityDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.facilities.verifyHospital(id, dto, principal);
  }
}
