import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module';

/**
 * Dedicated BullMQ worker process. Deployed as its own ECS service so that
 * request latency is never affected by scanning/notification load.
 */
async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  // eslint-disable-next-line no-console
  console.log('RaktaSetu workers started');
}

void bootstrap();
