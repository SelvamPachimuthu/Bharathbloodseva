import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

/** Transactional email via the configured SMTP relay. */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);

  constructor(private readonly config: ConfigService) {}

  async send(to: string, subject: string, text: string): Promise<{ providerRef: string }> {
    const host = this.config.get<string>('SMTP_HOST');
    if (!host) {
      this.logger.log(`[email:dev] ${to} | ${subject} | ${text}`);
      return { providerRef: `dev-email-${Date.now()}` };
    }

    const transport = nodemailer.createTransport({
      host,
      port: Number(this.config.get('SMTP_PORT') ?? 587),
      secure: Number(this.config.get('SMTP_PORT') ?? 587) === 465,
      auth: this.config.get('SMTP_USER')
        ? { user: this.config.get('SMTP_USER'), pass: this.config.get('SMTP_PASSWORD') }
        : undefined,
    });
    const info = await transport.sendMail({
      from: this.config.get('SMTP_FROM') ?? 'no-reply@raktasetu.example',
      to,
      subject,
      text,
    });
    return { providerRef: info.messageId };
  }
}
