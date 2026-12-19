import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AccessModule } from './common/access/access.module';
import { AuditModule } from './common/audit/audit.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { bullRootConfig } from './common/queue/bull.config';
import { RedisModule } from './common/redis/redis.module';
import { EmergencyModule } from './modules/emergency/emergency.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RealtimeModule } from './modules/realtime/realtime.module';

/**
 * Background worker application context. Runs the BullMQ processors, expiry
 * sweeps and notification dispatchers as a separate ECS service.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    BullModule.forRootAsync({ inject: [ConfigService], useFactory: bullRootConfig }),
    PrismaModule,
    RedisModule,
    CryptoModule,
    AccessModule,
    AuditModule,
    RealtimeModule,
    NotificationsModule,
    InventoryModule,
    EmergencyModule,
    JobsModule,
  ],
})
export class WorkerModule {}
