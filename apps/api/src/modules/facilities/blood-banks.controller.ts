import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { Public } from '../../common/auth/decorators/public.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import {
  ListFacilitiesQuery,
  RegisterBloodBankDto,
  UpdateBloodBankDto,
  VerifyFacilityDto,
} from './dto/facility.dto';
import { FacilitiesService } from './facilities.service';

@ApiTags('blood-banks')
@Controller('blood-banks')
export class BloodBanksController {
  constructor(private readonly facilities: FacilitiesService) {}

  @Public()
  @Get()
  list(@Query() query: ListFacilitiesQuery, @CurrentUser() principal?: AuthenticatedPrincipal) {
    return this.facilities.listBloodBanks(query, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:manage')
  @Post()
  register(@Body() dto: RegisterBloodBankDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.facilities.registerBloodBank(dto, principal);
  }

  @Public()
  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() principal?: AuthenticatedPrincipal) {
    return this.facilities.getBloodBank(id, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:manage')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateBloodBankDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.facilities.updateBloodBank(id, dto, principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('facility:verify')
  @Post(':id/verify')
  verify(
    @Param('id') id: string,
    @Body() dto: VerifyFacilityDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.facilities.verifyBloodBank(id, dto, principal);
  }
}
