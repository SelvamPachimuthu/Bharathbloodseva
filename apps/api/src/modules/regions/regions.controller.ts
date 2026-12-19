import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/decorators/public.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import { CreateCityDto, CreatePinCodeDto, ListCitiesQuery, UpdateCityDto } from './dto/region.dto';
import { RegionsService } from './regions.service';

@ApiTags('regions')
@Controller('regions')
export class RegionsController {
  constructor(private readonly regions: RegionsService) {}

  @Public()
  @Get('states')
  states() {
    return this.regions.states();
  }

  @Public()
  @Get('states/:stateId/districts')
  districts(@Param('stateId') stateId: string) {
    return this.regions.districts(stateId);
  }

  @Public()
  @Get('cities')
  cities(@Query() query: ListCitiesQuery) {
    return this.regions.cities(query.districtId, query.q);
  }

  @Public()
  @Get('districts/:districtId/cities')
  citiesByDistrict(@Param('districtId') districtId: string) {
    return this.regions.cities(districtId);
  }

  @Public()
  @Get('pin-codes/:code')
  pinCode(@Param('code') code: string) {
    return this.regions.pinCode(code);
  }

  @RequirePermissions('region:manage')
  @Post('cities')
  createCity(@Body() dto: CreateCityDto) {
    return this.regions.createCity(dto);
  }

  @RequirePermissions('region:manage')
  @Patch('cities/:id')
  updateCity(@Param('id') id: string, @Body() dto: UpdateCityDto) {
    return this.regions.updateCity(id, dto);
  }

  @RequirePermissions('region:manage')
  @Post('pin-codes')
  createPinCode(@Body() dto: CreatePinCodeDto) {
    return this.regions.createPinCode(dto);
  }
}
