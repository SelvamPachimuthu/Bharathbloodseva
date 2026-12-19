import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { ListNotificationsQuery, RegisterDeviceTokenDto, RemoveDeviceTokenDto } from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

@ApiBearerAuth()
@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() principal: AuthenticatedPrincipal, @Query() query: ListNotificationsQuery) {
    return this.notifications.list(principal.user.id, query.unreadOnly ?? false);
  }

  @Post('read-all')
  readAll(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.notifications.markAllRead(principal.user.id);
  }

  @Post(':id/read')
  read(@CurrentUser() principal: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.notifications.markRead(principal.user.id, id);
  }

  @Post('device-tokens')
  registerToken(@CurrentUser() principal: AuthenticatedPrincipal, @Body() dto: RegisterDeviceTokenDto) {
    return this.notifications.registerDeviceToken(principal.user.id, dto.token, dto.platform);
  }

  @Delete('device-tokens')
  removeToken(@CurrentUser() principal: AuthenticatedPrincipal, @Body() dto: RemoveDeviceTokenDto) {
    return this.notifications.removeDeviceToken(principal.user.id, dto.token);
  }
}
