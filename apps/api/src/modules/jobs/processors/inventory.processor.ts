import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JOBS, QUEUES } from '../../../common/queue/queue.constants';
import { InventoryService } from '../../inventory/inventory.service';

@Processor(QUEUES.INVENTORY)
export class InventoryProcessor extends WorkerHost {
  constructor(private readonly inventory: InventoryService) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case JOBS.SCAN_EXPIRY:
        return this.inventory.scanExpiry();
      case JOBS.SNAPSHOT_INVENTORY:
        return this.inventory.snapshotInventory();
      case JOBS.CHECK_LOW_STOCK:
        return this.inventory.checkLowStock();
      default:
        return { skipped: job.name };
    }
  }
}
