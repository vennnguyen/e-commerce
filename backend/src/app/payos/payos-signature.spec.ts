import { createHmac } from 'node:crypto';
import {
  payosDataString,
  payosPaymentRequestSignature,
  payosVerify,
} from './payos-signature';

const KEY = 'test-checksum-key';
const hmac = (text: string) =>
  createHmac('sha256', KEY).update(text).digest('hex');

describe('payOS signatures', () => {
  it('builds the data string in alphabetical key order, nulls as empty', () => {
    expect(
      payosDataString({
        orderCode: 123,
        amount: 3000,
        description: 'DH0000042',
        counterAccountName: null,
        virtualAccountNumber: undefined,
        reference: 'null',
      }),
    ).toBe(
      'amount=3000&counterAccountName=&description=DH0000042&orderCode=123&reference=&virtualAccountNumber=',
    );
  });

  it('serializes arrays as JSON with sorted keys', () => {
    expect(
      payosDataString({ items: [{ quantity: 1, name: 'A', price: 2 }] }),
    ).toBe('items=[{"name":"A","price":2,"quantity":1}]');
  });

  it('signs a payment request over its five fields', () => {
    const request = {
      amount: 10000,
      cancelUrl: 'https://shop.test/cancel',
      description: 'DH0000042',
      orderCode: 42,
      returnUrl: 'https://shop.test/return',
    };
    expect(payosPaymentRequestSignature(request, KEY)).toBe(
      hmac(
        'amount=10000&cancelUrl=https://shop.test/cancel&description=DH0000042&orderCode=42&returnUrl=https://shop.test/return',
      ),
    );
  });

  it('verifies a webhook signature and rejects tampering', () => {
    const data = { orderCode: 42, amount: 10000, code: '00', desc: 'success' };
    const signature = hmac(payosDataString(data));
    expect(payosVerify(data, signature, KEY)).toBe(true);
    expect(payosVerify(data, signature.toUpperCase(), KEY)).toBe(true);
    expect(payosVerify({ ...data, amount: 1 }, signature, KEY)).toBe(false);
    expect(payosVerify(data, signature, 'other-key')).toBe(false);
    expect(payosVerify(data, 'not-hex', KEY)).toBe(false);
    expect(payosVerify(data, undefined, KEY)).toBe(false);
  });
});
