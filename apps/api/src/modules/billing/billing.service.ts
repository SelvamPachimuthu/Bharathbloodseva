import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import type { AuthenticatedPrincipal } from '../../common/auth/auth.types';
import { PrismaService } from '../../common/prisma/prisma.service';

interface CentralBillingEvent {
  id: string;
  type: string;
  data: {
    centralTenantId?: string;
    externalSubscriptionId?: string;
    planCode?: string;
    status?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    trialEndsAt?: string;
    cancelAtPeriodEnd?: boolean;
  };
}

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  plans() {
    return this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' },
    });
  }

  async subscriptionFor(principal: AuthenticatedPrincipal) {
    if (!principal.activeTenantId) throw new NotFoundException('No active tenant');
    const subscription = await this.prisma.subscription.findFirst({
      where: { tenantId: principal.activeTenantId, status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    return subscription;
  }

  async createCheckout(planCode: string, principal: AuthenticatedPrincipal) {
    if (!principal.activeTenantId) throw new BadRequestException('No active tenant');
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: planCode } });
    if (!plan) throw new NotFoundException('Unknown plan');
    const tenant = await this.prisma.tenant.findUnique({ where: { id: principal.activeTenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    // Checkout is hosted by the central billing service; this product only
    // constructs the redirect with its product and tenant context.
    const base = this.config.get<string>('CENTRAL_BILLING_CHECKOUT_URL');
    if (!base) throw new BadRequestException('Central billing checkout is not configured');
    const url = new URL(base);
    url.searchParams.set('product', 'raktasetu');
    url.searchParams.set('plan', planCode);
    url.searchParams.set('tenant', tenant.centralTenantId);
    return { redirectUrl: url.toString(), planCode, priceMonthly: plan.priceMonthly };
  }

  /** Verifies `sha256=<hex>` HMAC of the raw request body. */
  verifySignature(rawBody: Buffer | undefined, signature: string | undefined, payload: unknown): void {
    const secret = this.config.get<string>('CENTRAL_BILLING_WEBHOOK_SECRET');
    if (!secret) throw new UnauthorizedException('Billing webhook not configured');
    if (!signature) throw new UnauthorizedException('Missing signature');

    const body = rawBody ?? Buffer.from(JSON.stringify(payload));
    const expected = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
  }

  /** Idempotent webhook ingestion; replays are ignored. */
  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined, event: CentralBillingEvent) {
    this.verifySignature(rawBody, signature, event);
    if (!event?.id || !event?.type) throw new BadRequestException('Malformed billing event');

    const existing = await this.prisma.billingEvent.findUnique({ where: { externalId: event.id } });
    if (existing?.processedAt) return { received: true, duplicate: true };

    const tenant = event.data.centralTenantId
      ? await this.prisma.tenant.findUnique({ where: { centralTenantId: event.data.centralTenantId } })
      : null;

    const record = existing
      ? existing
      : await this.prisma.billingEvent.create({
          data: {
            tenantId: tenant?.id,
            externalId: event.id,
            type: event.type,
            payload: event as never,
          },
        });

    try {
      if (tenant && event.data.planCode) {
        const plan = await this.prisma.subscriptionPlan.findUnique({ where: { code: event.data.planCode } });
        if (plan) {
          if (event.data.externalSubscriptionId) {
            await this.prisma.subscription.upsert({
              where: { externalSubscriptionId: event.data.externalSubscriptionId },
              update: {
                status: (event.data.status ?? 'ACTIVE') as never,
                planId: plan.id,
                currentPeriodStart: event.data.currentPeriodStart ? new Date(event.data.currentPeriodStart) : undefined,
                currentPeriodEnd: event.data.currentPeriodEnd ? new Date(event.data.currentPeriodEnd) : undefined,
                trialEndsAt: event.data.trialEndsAt ? new Date(event.data.trialEndsAt) : undefined,
                cancelAtPeriodEnd: event.data.cancelAtPeriodEnd,
              },
              create: {
                tenantId: tenant.id,
                planId: plan.id,
                status: (event.data.status ?? 'ACTIVE') as never,
                externalSubscriptionId: event.data.externalSubscriptionId,
                currentPeriodStart: event.data.currentPeriodStart ? new Date(event.data.currentPeriodStart) : undefined,
                currentPeriodEnd: event.data.currentPeriodEnd ? new Date(event.data.currentPeriodEnd) : undefined,
                trialEndsAt: event.data.trialEndsAt ? new Date(event.data.trialEndsAt) : undefined,
              },
            });
          }
          if (event.type === 'subscription.cancelled') {
            await this.prisma.tenant.update({
              where: { id: tenant.id },
              data: { status: 'CANCELLED' },
            });
          }
        }
      }
      await this.prisma.billingEvent.update({
        where: { id: record.id },
        data: { processedAt: new Date(), errorMessage: null },
      });
    } catch (error) {
      await this.prisma.billingEvent.update({
        where: { id: record.id },
        data: { errorMessage: (error as Error).message },
      });
      throw error;
    }

    return { received: true, duplicate: false };
  }
}
