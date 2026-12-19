import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeModule } from './realtime.module';

@Module({
  imports: [RealtimeModule, AuthModule],
  providers: [RealtimeGateway],
})
export class RealtimeGatewayModule {}
