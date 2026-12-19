import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { JOBS, QUEUES } from '../../common/queue/queue.constants';

/**
 * Registers recurring jobs. Only the worker process imports JobsModule, so the
 * API never schedules duplicates.
 */
@Injectable()
export class SchedulerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectQueue(QUEUES.INVENTORY) private readonly inventoryQueue: Queue,
    @InjectQueue(QUEUES.REQUESTS) private readonly requestsQueue: Queue,
  ) {}

  async onApplicationBootstrap() {
    const schedules = [
      { queue: this.inventoryQueue, name: JOBS.SCAN_EXPIRY, every: 15 * 60_000 },
      { queue: this.inventoryQueue, name: JOBS.CHECK_LOW_STOCK, every: 30 * 60_000 },
      { queue: this.inventoryQueue, name: JOBS.SNAPSHOT_INVENTORY, every: 60 * 60_000 },
      { queue: this.requestsQueue, name: JOBS.EXPIRE_RESERVATIONS, every: 5 * 60_000 },
      { queue: this.requestsQueue, name: JOBS.EXPIRE_REQUESTS, every: 10 * 60_000 },
    ];

    for (const schedule of schedules) {
      await schedule.queue.add(
        schedule.name,
        {},
        {
          repeat: { every: schedule.every },
          jobId: `recurring-${schedule.name}`,
          removeOnComplete: { count: 100 },
          removeOnFail: { count: 500 },
        },
      );
      this.logger.log(`Scheduled ${schedule.name} every ${schedule.every / 60_000} min`);
    }
  }
}
