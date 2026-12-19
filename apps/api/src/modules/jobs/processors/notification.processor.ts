import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JOBS, QUEUES } from '../../../common/queue/queue.constants';
import { NotificationsService } from '../../notifications/notifications.service';

@Processor(QUEUES.NOTIFICATIONS)
export class NotificationProcessor extends WorkerHost {
  constructor(private readonly notifications: NotificationsService) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case JOBS.DISPATCH_NOTIFICATION:
        return this.notifications.dispatch(job.data.notificationId as string);
      default:
        return { skipped: job.name };
    }
  }
}
