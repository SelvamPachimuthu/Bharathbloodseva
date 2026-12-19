import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { importPKCS8, SignJWT } from 'jose';

/**
 * Firebase Cloud Messaging HTTP v1 sender.
 * Requires FCM_PROJECT_ID, FCM_CLIENT_EMAIL and FCM_PRIVATE_KEY (service
 * account). Falls back to structured logging when not configured (dev).
 */
@Injectable()
export class PushProvider {
  private readonly logger = new Logger(PushProvider.name);
  private cached?: { token: string; expiresAt: number };

  constructor(private readonly config: ConfigService) {}

  async send(
    deviceToken: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<{ providerRef: string }> {
    const projectId = this.config.get<string>('FCM_PROJECT_ID');
    const clientEmail = this.config.get<string>('FCM_CLIENT_EMAIL');
    const privateKey = this.config.get<string>('FCM_PRIVATE_KEY');

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.log(`[push:dev] ${title} → ${deviceToken.slice(0, 12)}…`);
      return { providerRef: `dev-push-${Date.now()}` };
    }

    const accessToken = await this.getAccessToken(clientEmail, privateKey);
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token: deviceToken,
          notification: { title, body },
          data: Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [k, String(v)])),
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`FCM send failed ${response.status}: ${await response.text()}`);
    }
    const json = (await response.json()) as { name?: string };
    return { providerRef: json.name ?? 'fcm-ok' };
  }

  private async getAccessToken(clientEmail: string, privateKey: string): Promise<string> {
    if (this.cached && this.cached.expiresAt > Date.now() + 60_000) return this.cached.token;

    const key = await importPKCS8(privateKey.replace(/\\n/g, '\n'), 'RS256');
    const iat = Math.floor(Date.now() / 1000);
    const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(clientEmail)
      .setSubject(clientEmail)
      .setAudience('https://oauth2.googleapis.com/token')
      .setIssuedAt(iat)
      .setExpirationTime(iat + 3600)
      .sign(key);

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!response.ok) throw new Error(`FCM OAuth failed ${response.status}: ${await response.text()}`);
    const json = (await response.json()) as { access_token: string; expires_in: number };
    this.cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
    return json.access_token;
  }
}
