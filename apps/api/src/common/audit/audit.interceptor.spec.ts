import { redact } from './audit.interceptor';

describe('audit redaction', () => {
  it('removes patient-identifying and secret fields but keeps clinical-safe keys', () => {
    const result = redact({
      patientName: 'Ravi Kumar',
      contactPhone: '+919840012345',
      bloodGroup: 'O_NEGATIVE',
      nested: { authorization: 'Bearer abc', units: 2 },
    });
    expect(result).toEqual({
      patientName: '[redacted]',
      contactPhone: '[redacted]',
      bloodGroup: 'O_NEGATIVE',
      nested: { authorization: '[redacted]', units: 2 },
    });
  });

  it('caps arrays and deep objects', () => {
    const result = redact({ items: Array.from({ length: 50 }, (_, i) => i) }) as { items: number[] };
    expect(result.items).toHaveLength(20);
  });
});
