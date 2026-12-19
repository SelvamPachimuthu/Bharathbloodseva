import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ROLE_LABELS, ROLE_PERMISSIONS, ROLES } from '@raktasetu/shared';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { Public } from '../../common/auth/decorators/public.decorator';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { AuthService } from './auth.service';

class DevTokenDto {
  @IsString()
  @MinLength(1)
  centralUserId!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  tenantId?: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() principal: AuthenticatedPrincipal) {
    return {
      id: principal.user.id,
      centralUserId: principal.user.centralUserId,
      fullName: principal.user.fullName,
      email: principal.user.email,
      phone: principal.user.phone,
      roles: principal.roles,
      permissions: principal.permissions,
      activeTenantId: principal.activeTenantId,
      memberships: principal.memberships.map((m) => ({
        tenantId: m.tenantId,
        tenantSlug: m.tenant.slug,
        role: m.role,
        scope: m.scope,
        facilityId: m.facilityId,
        regionCityId: m.regionCityId,
        regionDistrictId: m.regionDistrictId,
      })),
    };
  }

  @Public()
  @Get('roles')
  roles() {
    return ROLES.map((role) => ({
      role,
      label: ROLE_LABELS[role],
      permissions: ROLE_PERMISSIONS[role],
    }));
  }

  /**
   * Local development login. In production the central identity service
   * issues tokens and this route refuses requests.
   */
  @Public()
  @Post('dev-token')
  devToken(@Body() dto: DevTokenDto) {
    return this.authService.issueDevToken(dto);
  }
}
