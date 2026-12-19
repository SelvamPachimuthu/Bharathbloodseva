import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUES } from '../../common/queue/queue.constants';
import { EmergencyModule } from '../emergency/emergency.module';
import { InventoryModule } from '../inventory/inventory.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmergencyProcessor } from './processors/emergency.processor';
import { InventoryProcessor } from './processors/inventory.processor';
import { NotificationProcessor } from './processors/notification.processor';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: QUEUES.NOTIFICATIONS },
      { name: QUEUES.INVENTORY },
      { name: QUEUES.REQUESTS },
    ),
    NotificationsModule,
    InventoryModule,
    EmergencyModule,
  ],
  providers: [NotificationProcessor, InventoryProcessor, EmergencyProcessor, SchedulerService],
})
export class JobsModule {}
