import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { EncryptionService } from './encryption.service';

function config(values: Record<string, string | undefined>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

describe('EncryptionService', () => {
  const key = randomBytes(32).toString('base64');

  it('round-trips patient data without exposing plaintext', () => {
    const service = new EncryptionService(config({ FIELD_ENCRYPTION_KEY: key }));
    const ciphertext = service.encrypt('Ravi Kumar');
    expect(ciphertext).toBeTruthy();
    expect(ciphertext).not.toContain('Ravi');
    expect(ciphertext?.startsWith('v1.')).toBe(true);
    expect(service.decrypt(ciphertext)).toBe('Ravi Kumar');
  });

  it('uses a random IV so equal plaintexts differ', () => {
    const service = new EncryptionService(config({ FIELD_ENCRYPTION_KEY: key }));
    expect(service.encrypt('O_NEGATIVE')).not.toEqual(service.encrypt('O_NEGATIVE'));
  });

  it('rejects tampered ciphertext', () => {
    const service = new EncryptionService(config({ FIELD_ENCRYPTION_KEY: key }));
    const ciphertext = service.encrypt('sensitive')!;
    const tampered = ciphertext.slice(0, -2) + (ciphertext.endsWith('AA') ? 'BB' : 'AA');
    expect(service.decrypt(tampered)).toBeNull();
  });

  it('refuses to start in production without a key', () => {
    expect(() => new EncryptionService(config({ NODE_ENV: 'production' }))).toThrow(
      /FIELD_ENCRYPTION_KEY/,
    );
  });

  it('masks phone numbers and names', () => {
    const service = new EncryptionService(config({ FIELD_ENCRYPTION_KEY: key }));
    expect(service.maskPhone('+919840012345')).toBe('••••••2345');
    expect(service.maskName('Ravi Kumar')).toBe('Ravi K.');
  });
});
