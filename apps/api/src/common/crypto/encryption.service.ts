import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';

/**
 * AES-256-GCM field encryption for patient and donor-identifying data.
 * Ciphertext format: v1.<iv>.<tag>.<ciphertext> (base64url).
 *
 * The key comes from the FIELD_ENCRYPTION_KEY environment variable (32 bytes,
 * base64). Production refuses to start without it.
 */
@Injectable()
export class EncryptionService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const raw = config.get<string>('FIELD_ENCRYPTION_KEY');
    const isProduction = config.get<string>('NODE_ENV') === 'production';

    if (raw) {
      const decoded = Buffer.from(raw, 'base64');
      if (decoded.length !== 32) {
        throw new Error('FIELD_ENCRYPTION_KEY must be 32 bytes base64-encoded');
      }
      this.key = decoded;
    } else if (isProduction) {
      throw new Error('FIELD_ENCRYPTION_KEY is required in production');
    } else {
      this.key = createHash('sha256').update('raktasetu-dev-only-key').digest();
    }
  }

  encrypt(plaintext: string | null | undefined): string | null {
    if (plaintext === null || plaintext === undefined || plaintext === '') return null;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return ['v1', iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
  }

  decrypt(payload: string | null | undefined): string | null {
    if (!payload) return null;
    const [version, ivPart, tagPart, dataPart] = payload.split('.');
    if (version !== 'v1' || !ivPart || !tagPart || !dataPart) return null;
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(ivPart, 'base64url'));
      decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
      return Buffer.concat([decipher.update(Buffer.from(dataPart, 'base64url')), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }

  /** Deterministic HMAC used for equality lookups without storing plaintext. */
  lookupHash(value: string): string {
    return createHmac('sha256', this.key).update(value).digest('hex');
  }

  maskPhone(phone: string | null | undefined): string | null {
    if (!phone) return null;
    const visible = phone.slice(-4);
    return `••••••${visible}`;
  }

  maskName(name: string | null | undefined): string | null {
    if (!name) return null;
    const parts = name.trim().split(/\s+/);
    return parts
      .map((part, index) => (index === 0 ? part : `${part.charAt(0)}.`))
      .join(' ');
  }
}
