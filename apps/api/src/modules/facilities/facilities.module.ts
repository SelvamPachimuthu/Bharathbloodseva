import { Module } from '@nestjs/common';
import { BloodBanksController } from './blood-banks.controller';
import { FacilitiesService } from './facilities.service';
import { HospitalsController } from './hospitals.controller';

@Module({
  controllers: [BloodBanksController, HospitalsController],
  providers: [FacilitiesService],
  exports: [FacilitiesService],
})
export class FacilitiesModule {}
