import { Module } from '@nestjs/common';
import { EmergencyModule } from '../emergency/emergency.module';
import { InventoryModule } from '../inventory/inventory.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [InventoryModule, EmergencyModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
