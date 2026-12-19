import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import { AdminService } from './admin.service';
import {
  AdminUsersQuery,
  AuditLogQuery,
  EmergencyMonitorQuery,
  RunJobDto,
  VerificationQueueQuery,
} from './dto/admin.dto';

@ApiBearerAuth()
@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Super Admin: everything across the product. */
  @RequirePermissions('facility:verify')
  @Get('platform-overview')
  platformOverview() {
    return this.admin.platformOverview();
  }

  /** City / District administrator overview. */
  @RequirePermissions('analytics:read:region')
  @Get('region-overview')
  regionOverview(@CurrentUser() principal: AuthenticatedPrincipal, @Query('cityId') cityId?: string) {
    return this.admin.regionOverview(principal, cityId);
  }

  @RequirePermissions('facility:verify')
  @Get('verifications')
  verifications(@Query() query: VerificationQueueQuery) {
    return this.admin.verificationQueue(query);
  }

  @RequirePermissions('user:manage')
  @Get('users')
  users(@Query() query: AdminUsersQuery, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.admin.users(query, principal);
  }

  @RequirePermissions('audit:read')
  @Get('audit-logs')
  auditLogs(@Query() query: AuditLogQuery, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.admin.auditLogs(query, principal);
  }

  @RequirePermissions('emergency:track:region')
  @Get('emergency-monitor')
  emergencyMonitor(
    @Query() query: EmergencyMonitorQuery,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.admin.emergencyMonitor(query, principal);
  }

  @RequirePermissions('analytics:read:region')
  @Get('inventory-freshness')
  inventoryFreshness(@Query('cityId') cityId?: string) {
    return this.admin.inventoryFreshness(cityId);
  }

  /** Ops trigger for scheduled maintenance jobs (also run by BullMQ). */
  @RequirePermissions('tenant:manage')
  @Post('jobs/:job')
  runJob(@Param('job') job: string, @Body() _dto: RunJobDto) {
    return this.admin.runJob(job);
  }
}
