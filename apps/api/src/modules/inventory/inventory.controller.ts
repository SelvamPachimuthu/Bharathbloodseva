import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import {
  DiscardUnitDto,
  ExpiringQuery,
  IssueUnitsDto,
  ListReservationsQuery,
  ListUnitsQuery,
  RegisterBatchDto,
  RegisterUnitDto,
  ReleaseUnitDto,
  ReserveUnitsDto,
  SetThresholdDto,
  TestUnitDto,
} from './dto/inventory.dto';
import { InventoryService } from './inventory.service';
import { ReservationService } from './reservation.service';

@ApiBearerAuth()
@ApiTags('inventory')
@Controller('inventory')
export class InventoryController {
  constructor(
    private readonly inventory: InventoryService,
    private readonly reservations: ReservationService,
  ) {}

  // ── Units & batches ──────────────────────────────────────────────────
  @RequirePermissions('inventory:write')
  @Post('facilities/:facilityId/batches')
  registerBatch(
    @Param('facilityId') facilityId: string,
    @Body() dto: RegisterBatchDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.registerBatch(facilityId, dto, principal);
  }

  @RequirePermissions('inventory:write')
  @Post('facilities/:facilityId/units')
  registerUnit(
    @Param('facilityId') facilityId: string,
    @Body() dto: RegisterUnitDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.registerUnit(facilityId, dto, principal);
  }

  @RequirePermissions('inventory:read')
  @Get('units')
  listUnits(@Query() query: ListUnitsQuery, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.inventory.listUnits(query, principal);
  }

  @RequirePermissions('inventory:read')
  @Get('units/:id')
  getUnit(@Param('id') id: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.inventory.getUnit(id, principal);
  }

  @RequirePermissions('inventory:write')
  @Post('units/:id/test')
  testUnit(
    @Param('id') id: string,
    @Body() dto: TestUnitDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.testUnit(id, dto, principal);
  }

  @RequirePermissions('inventory:release')
  @Post('units/:id/release')
  releaseUnit(
    @Param('id') id: string,
    @Body() dto: ReleaseUnitDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.releaseUnit(id, dto, principal);
  }

  @RequirePermissions('inventory:write')
  @Post('units/:id/discard')
  discardUnit(
    @Param('id') id: string,
    @Body() dto: DiscardUnitDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.discardUnit(id, dto, principal);
  }

  // ── Reservations & issuance ─────────────────────────────────────────
  @RequirePermissions('inventory:write')
  @Post('reservations')
  reserve(@Body() dto: ReserveUnitsDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.reservations.reserve(dto, principal);
  }

  @RequirePermissions('inventory:write')
  @Post('reservations/:id/cancel')
  cancelReservation(@Param('id') id: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.reservations.cancel(id, principal);
  }

  @RequirePermissions('inventory:read')
  @Get('reservations')
  listReservations(
    @Query() query: ListReservationsQuery,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.reservations.listReservations(query, principal);
  }

  @RequirePermissions('issuance:write')
  @Post('issuances')
  issue(@Body() dto: IssueUnitsDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.reservations.issue(dto, principal);
  }

  // ── Thresholds & expiry ─────────────────────────────────────────────
  @RequirePermissions('inventory:read')
  @Get('facilities/:facilityId/thresholds')
  listThresholds(@Param('facilityId') facilityId: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.inventory.listThresholds(facilityId, principal);
  }

  @RequirePermissions('inventory:write')
  @Put('facilities/:facilityId/thresholds')
  setThreshold(
    @Param('facilityId') facilityId: string,
    @Body() dto: SetThresholdDto,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.setThreshold(facilityId, dto, principal);
  }

  @RequirePermissions('inventory:read')
  @Get('facilities/:facilityId/expiring')
  expiring(
    @Param('facilityId') facilityId: string,
    @Query() query: ExpiringQuery,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ) {
    return this.inventory.listUnits(
      { facilityId, expiringInDays: query.days ?? 7, page: 1, pageSize: 100 },
      principal,
    );
  }

  @RequirePermissions('inventory:read')
  @Get('facilities/:facilityId/report')
  facilityReport(@Param('facilityId') facilityId: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.inventory.facilityReport(facilityId, principal);
  }

  // ── Hospital stock ──────────────────────────────────────────────────
  @RequirePermissions('inventory:read')
  @Get('hospitals/:hospitalId/stock')
  hospitalStock(@Param('hospitalId') hospitalId: string, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.inventory.hospitalStock(hospitalId, principal);
  }
}
