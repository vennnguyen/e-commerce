import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * payOS signatures (https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/):
 * HMAC-SHA256 with the checksum key, hex, over "key=value&..." in
 * alphabetical key order; null/undefined (and the strings "null" and
 * "undefined") become "", arrays are JSON with sorted keys.
 */
export function payosDataString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => `${key}=${serializeValue(data[key])}`)
    .join('&');
}

function serializeValue(value: unknown): string {
  if (
    value === null ||
    value === undefined ||
    value === 'null' ||
    value === 'undefined'
  ) {
    return '';
  }
  if (Array.isArray(value)) {
    return JSON.stringify(
      value.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? sortKeys(item as Record<string, unknown>)
          : item,
      ),
    );
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value as string | number | boolean);
}

function sortKeys(object: Record<string, unknown>) {
  return Object.fromEntries(
    Object.keys(object)
      .sort()
      .map((key) => [key, object[key]]),
  );
}

export function payosSign(dataString: string, checksumKey: string): string {
  return createHmac('sha256', checksumKey).update(dataString).digest('hex');
}

/** Signature of a create-payment-link request: five fixed fields. */
export function payosPaymentRequestSignature(
  request: {
    amount: number;
    cancelUrl: string;
    description: string;
    orderCode: number;
    returnUrl: string;
  },
  checksumKey: string,
): string {
  return payosSign(
    `amount=${request.amount}&cancelUrl=${request.cancelUrl}&description=${request.description}&orderCode=${request.orderCode}&returnUrl=${request.returnUrl}`,
    checksumKey,
  );
}

export function payosVerify(
  data: Record<string, unknown>,
  signature: unknown,
  checksumKey: string,
): boolean {
  if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature)) {
    return false;
  }
  const expected = new Uint8Array(
    Buffer.from(payosSign(payosDataString(data), checksumKey), 'hex'),
  );
  const given = new Uint8Array(Buffer.from(signature, 'hex'));
  return timingSafeEqual(expected, given);
}
