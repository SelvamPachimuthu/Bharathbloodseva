import { Body, Controller, Get, Headers, Ip, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import { ConsentDto, RecordDonationDto, RegisterDonorDto, UpdateDonorDto } from './dto/donor.dto';
import { DonorsService } from './donors.service';

@ApiBearerAuth()
@ApiTags('donors')
@Controller('donors')
export class DonorsController {
  constructor(private readonly donors: DonorsService) {}

  @RequirePermissions('donor:register')
  @Post('register')
  register(@CurrentUser() principal: AuthenticatedPrincipal, @Body() dto: RegisterDonorDto) {
    return this.donors.register(principal.user.id, dto);
  }

  @Get('me')
  me(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.donors.getMyProfile(principal.user.id);
  }

  @Patch('me')
  update(@CurrentUser() principal: AuthenticatedPrincipal, @Body() dto: UpdateDonorDto) {
    return this.donors.updateMyProfile(principal.user.id, dto);
  }

  @Get('me/consents')
  consents(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.donors.getMyProfile(principal.user.id).then((p) => p.consents);
  }

  @Post('me/consents')
  recordConsent(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() dto: ConsentDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.donors.recordConsent(principal.user.id, dto, ip, userAgent);
  }

  @Get('me/donations')
  donations(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.donors.donationHistory(principal.user.id);
  }

  @RequirePermissions('donor:export')
  @Get('me/export')
  exportData(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.donors.exportMyData(principal.user.id);
  }

  @RequirePermissions('donor:read:contact')
  @Get(':id')
  staffView(@Param('id') id: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.donors.getDonorForStaff(id, principal);
  }

  @RequirePermissions('inventory:write')
  @Post(':id/donations')
  recordDonation(
    @Param('id') id: string,
    @Body() dto: RecordDonationDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.donors.recordDonation(id, dto, principal);
  }
}
