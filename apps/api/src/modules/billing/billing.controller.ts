import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator';
import { Public } from '../../common/auth/decorators/public.decorator';
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator';
import { BillingService } from './billing.service';
import { CheckoutDto } from './dto/billing.dto';

@ApiTags('billing')
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Public()
  @Get('plans')
  plans() {
    return this.billing.plans();
  }

  @ApiBearerAuth()
  @Get('subscription')
  subscription(@CurrentUser() principal: AuthenticatedPrincipal) {
    return this.billing.subscriptionFor(principal);
  }

  @ApiBearerAuth()
  @RequirePermissions('subscription:manage')
  @Post('checkout')
  checkout(@Body() dto: CheckoutDto, @CurrentUser() principal: AuthenticatedPrincipal) {
    return this.billing.createCheckout(dto.planCode, principal);
  }

  /**
   * Signed webhook from the central billing service. Signature is verified
   * against the raw body; events are idempotent by external id.
   */
  @Public()
  @Post('webhooks/central')
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-central-signature') signature: string | undefined,
    @Body() body: unknown,
  ) {
    if (!body || typeof body !== 'object') throw new BadRequestException('Invalid payload');
    return this.billing.handleWebhook(request.rawBody, signature, body as never);
  }
}
