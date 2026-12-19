import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import {
  CancelEmergencyRequestDto,
  ConfirmAvailabilityDto,
  CreateEmergencyRequestDto,
  DeclineAvailabilityDto,
  ListEmergencyRequestsQuery,
  VerifyEmergencyRequestDto,
} from './dto/emergency.dto';
import { EmergencyService } from './emergency.service';

@ApiBearerAuth()
@ApiTags('emergency-requests')
@Controller('emergency-requests')
export class EmergencyController {
  constructor(private readonly emergency: EmergencyService) {}

  @RequirePermissions('emergency:create')
  @Post()
  create(@Body() dto: CreateEmergencyRequestDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.emergency.create(dto, principal);
  }

  @Get()
  list(@Query() query: ListEmergencyRequestsQuery, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.emergency.list(query, principal);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.emergency.get(id, principal);
  }

  @RequirePermissions('emergency:verify')
  @Post(':id/verify')
  verify(
    @Param('id') id: string,
    @Body() dto: VerifyEmergencyRequestDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.emergency.verify(id, dto, principal);
  }

  @RequirePermissions('emergency:verify')
  @Post(':id/search')
  search(@Param('id') id: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.emergency.search(id, principal);
  }

  @RequirePermissions('emergency:confirm')
  @Post(':id/facilities/:facilityId/confirm')
  confirm(
    @Param('id') id: string,
    @Param('facilityId') facilityId: string,
    @Body() dto: ConfirmAvailabilityDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.emergency.confirmAvailability(id, facilityId, dto, principal);
  }

  @RequirePermissions('emergency:confirm')
  @Post(':id/facilities/:facilityId/decline')
  decline(
    @Param('id') id: string,
    @Param('facilityId') facilityId: string,
    @Body() dto: DeclineAvailabilityDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.emergency.declineAvailability(id, facilityId, dto, principal);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelEmergencyRequestDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.emergency.cancel(id, dto, principal);
  }
}
