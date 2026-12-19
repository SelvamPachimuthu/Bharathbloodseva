import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/decorators/public.decorator';
import { AvailabilityService } from './availability.service';
import { AvailabilityQueryDto } from './dto/inventory.dto';

@ApiTags('availability')
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  /** City-wise blood availability. Public, no patient data returned. */
  @Public()
  @Get()
  search(@Query() query: AvailabilityQueryDto) {
    return this.availability.search(query);
  }

  /** Facility-level availability for the public blood bank directory. */
  @Public()
  @Get('facilities')
  facilities(@Query() query: AvailabilityQueryDto) {
    return this.availability.facilities(query);
  }

  /** Data freshness per verified facility (city dashboard indicator). */
  @Public()
  @Get('freshness')
  freshness(@Query('cityId') cityId?: string) {
    return this.availability.freshness(cityId);
  }

  /** Totals by blood group for mobile home cards. */
  @Public()
  @Get('summary')
  summary(@Query() query: AvailabilityQueryDto) {
    return this.availability.summary(query);
  }
}
