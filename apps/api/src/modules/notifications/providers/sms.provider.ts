import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Provider-agnostic transactional SMS sender. Configure SMS_PROVIDER_ENDPOINT
 * for the aggregator in use (MSG91, Karix, Gupshup …) with an API key in the
 * `authkey` header. Falls back to structured logging in development.
 */
@Injectable()
export class SmsProvider {
  private readonly logger = new Logger(SmsProvider.name);

  constructor(private readonly config: ConfigService) {}

  async send(phone: string, message: string): Promise<{ providerRef: string }> {
    const endpoint = this.config.get<string>('SMS_PROVIDER_ENDPOINT');
    const apiKey = this.config.get<string>('SMS_API_KEY');
    const sender = this.config.get<string>('SMS_SENDER_ID') ?? 'RAKTS';

    if (!endpoint || !apiKey) {
      this.logger.log(`[sms:dev] ${phone}: ${message}`);
      return { providerRef: `dev-sms-${Date.now()}` };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', authkey: apiKey },
      body: JSON.stringify({ sender, to: phone, message }),
    });
    if (!response.ok) throw new Error(`SMS failed ${response.status}: ${await response.text()}`);
    return { providerRef: `sms-${Date.now()}` };
  }
}
