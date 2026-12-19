import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/decorators/public.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import { IntegrationsService } from './integrations.service';

@ApiTags('integrations')
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  @ApiBearerAuth()
  @RequirePermissions('integration:manage')
  @Get()
  list() {
    return this.integrations.list();
  }

  @Public()
  @Get('eraktkosh/status')
  eraktkoshStatus() {
    return this.integrations.eraktkoshStatus();
  }

  @ApiBearerAuth()
  @RequirePermissions('integration:manage')
  @Post('eraktkosh/sync')
  sync() {
    return this.integrations.syncERaktkosh();
  }
}
