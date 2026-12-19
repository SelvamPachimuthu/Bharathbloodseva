import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { ReservationService } from './reservation.service';

@Module({
  imports: [NotificationsModule, RealtimeModule],
  controllers: [InventoryController, AvailabilityController],
  providers: [InventoryService, ReservationService, AvailabilityService],
  exports: [InventoryService, ReservationService, AvailabilityService],
})
export class InventoryModule {}
