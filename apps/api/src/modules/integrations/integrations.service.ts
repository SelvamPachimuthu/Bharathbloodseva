import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';

/**
 * External integration registry. The product never pretends an integration is
 * live: a connection is CONNECTED only when credentials are configured and
 * an authorized exchange has happened.
 */
@Injectable()
export class IntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async list() {
    const rows = await this.prisma.integrationConnection.findMany({ orderBy: { type: 'asc' } });
    return {
      connections: rows,
      providers: {
        fcm: Boolean(this.config.get('FCM_PROJECT_ID')),
        sms: Boolean(this.config.get('SMS_PROVIDER_ENDPOINT') && this.config.get('SMS_API_KEY')),
        email: Boolean(this.config.get('SMTP_HOST')),
        maps: Boolean(this.config.get('MAPBOX_TOKEN')),
        eraktkosh: Boolean(this.config.get('ERAKTKOSH_ENABLED') === 'true' && this.config.get('ERAKTKOSH_API_KEY')),
      },
    };
  }

  async eraktkoshStatus() {
    const connection = await this.prisma.integrationConnection.findFirst({
      where: { type: 'ERAKTKOSH' },
    });
    const enabled = this.config.get('ERAKTKOSH_ENABLED') === 'true';
    return {
      enabled,
      configured: Boolean(this.config.get('ERAKTKOSH_BASE_URL') && this.config.get('ERAKTKOSH_API_KEY')),
      status: connection?.status ?? 'DISCONNECTED',
      lastSyncAt: connection?.lastSyncAt ?? null,
      note:
        'e-RaktKosh integration requires written authorization, API credentials and data-sharing approval from the national blood transfusion authority. No data is exchanged until that access is granted.',
    };
  }

  async syncERaktkosh() {
    const status = await this.eraktkoshStatus();
    if (!status.enabled || !status.configured) {
      throw new BadRequestException(
        'e-RaktKosh integration is not authorized or configured. See docs/integration-eraktkosh.md.',
      );
    }
    // Real exchange is implemented only after authorized API access is granted.
    throw new BadRequestException('e-RaktKosh API access has not been authorized yet.');
  }
}
