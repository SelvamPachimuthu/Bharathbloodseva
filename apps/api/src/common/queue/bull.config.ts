import type { BullRootModuleOptions } from '@nestjs/bullmq';
import type { ConfigService } from '@nestjs/config';
import { parseRedisUrl } from '../redis/redis.util';

export function bullRootConfig(config: ConfigService): BullRootModuleOptions {
  return {
    connection: parseRedisUrl(config.get<string>('REDIS_URL') ?? 'redis://localhost:6379'),
  };
}
