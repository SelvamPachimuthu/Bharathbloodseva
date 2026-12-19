import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { JOBS, QUEUES } from '../../../common/queue/queue.constants';
import { EmergencyService } from '../../emergency/emergency.service';
import { ReservationService } from '../../inventory/reservation.service';

@Processor(QUEUES.REQUESTS)
export class EmergencyProcessor extends WorkerHost {
  constructor(
    private readonly emergency: EmergencyService,
    private readonly reservations: ReservationService,
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    switch (job.name) {
      case JOBS.EXPIRE_RESERVATIONS:
        return this.reservations.expireReservations();
      case JOBS.EXPIRE_REQUESTS:
        return this.emergency.expireRequests();
      default:
        return { skipped: job.name };
    }
  }
}
