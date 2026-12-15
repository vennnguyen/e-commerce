import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { payosPaymentRequestSignature, payosVerify } from './payos-signature';

/** Link states payOS reports; anything else is treated as still pending. */
export type PayosLinkStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'CANCELLED'
  | 'EXPIRED';

export interface PayosCreateLinkInput {
  orderCode: number;
  /** Integer VND. */
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  expiresAt: Date;
  buyerName?: string;
  buyerPhone?: string;
  buyerEmail?: string;
  items?: Array<{ name: string; quantity: number; price: number }>;
}

export interface PayosLink {
  paymentLinkId: string;
  checkoutUrl: string;
  qrCode: string | null;
  status: PayosLinkStatus;
}

export interface PayosLinkInfo {
  status: PayosLinkStatus;
  amount: number;
  amountPaid: number;
  /** Bank reference of the paying transaction, when payOS reports one. */
  reference: string | null;
}

interface PayosEnvelope<T> {
  code?: string;
  desc?: string;
  data?: T | null;
}

const TIMEOUT_MS = 10_000;

/**
 * payOS REST API (https://payos.vn/docs/api/), called directly with fetch.
 * Optional like Supabase: without PAYOS_CLIENT_ID / PAYOS_API_KEY /
 * PAYOS_CHECKSUM_KEY the app starts and bank-transfer payments answer 503.
 */
@Injectable()
export class PayosClient {
  private readonly clientId: string;
  private readonly apiKey: string;
  private readonly checksumKey: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService, private readonly logger: PinoLogger) {
    this.logger.setContext(PayosClient.name);
    this.clientId = config.get<string>('PAYOS_CLIENT_ID')?.trim() ?? '';
    this.apiKey = config.get<string>('PAYOS_API_KEY')?.trim() ?? '';
    this.checksumKey = config.get<string>('PAYOS_CHECKSUM_KEY')?.trim() ?? '';
    this.baseUrl = (
      config.get<string>('PAYOS_BASE_URL')?.trim() ||
      'https://api-merchant.payos.vn'
    ).replace(/\/+$/, '');
  }

  get configured(): boolean {
    return Boolean(this.clientId && this.apiKey && this.checksumKey);
  }

  async createLink(input: PayosCreateLinkInput): Promise<PayosLink> {
    this.assertConfigured();
    const request = {
      orderCode: input.orderCode,
      amount: input.amount,
      description: input.description,
      returnUrl: input.returnUrl,
      cancelUrl: input.cancelUrl,
    };
    const data = await this.call<{
      paymentLinkId: string;
      checkoutUrl: string;
      qrCode?: string;
      status?: string;
    }>('POST', '/v2/payment-requests', {
      ...request,
      // A Unix timestamp in seconds.
      expiredAt: Math.floor(input.expiresAt.getTime() / 1000),
      buyerName: input.buyerName,
      buyerPhone: input.buyerPhone,
      buyerEmail: input.buyerEmail ?? undefined,
      items: input.items,
      signature: payosPaymentRequestSignature(request, this.checksumKey),
    });
    return {
      paymentLinkId: data.paymentLinkId,
      checkoutUrl: data.checkoutUrl,
      qrCode: data.qrCode ?? null,
      status: (data.status as PayosLinkStatus) ?? 'PENDING',
    };
  }

  async getLink(orderCode: number): Promise<PayosLinkInfo> {
    this.assertConfigured();
    const data = await this.call<{
      status: string;
      amount: number;
      amountPaid: number;
      transactions?: Array<{ reference?: string }> | null;
    }>('GET', `/v2/payment-requests/${orderCode}`);
    return {
      status: data.status as PayosLinkStatus,
      amount: Number(data.amount),
      amountPaid: Number(data.amountPaid ?? 0),
      reference: data.transactions?.[0]?.reference ?? null,
    };
  }

  /** Best effort: a link that cannot be cancelled still expires by itself. */
  async cancelLink(orderCode: number, reason: string): Promise<void> {
    if (!this.configured) return;
    try {
      await this.call('POST', `/v2/payment-requests/${orderCode}/cancel`, {
        cancellationReason: reason,
      });
    } catch (error) {
      this.logger.warn({ err: error, orderCode, msg: 'payos.cancel.failed' });
    }
  }

  /** Checks a webhook's `signature` over its `data` with the checksum key. */
  verifyWebhook(data: unknown, signature: unknown): boolean {
    if (!this.checksumKey || !data || typeof data !== 'object') return false;
    return payosVerify(
      data as Record<string, unknown>,
      signature,
      this.checksumKey,
    );
  }

  assertConfigured() {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Thanh toán chuyển khoản (PayOS) chưa được cấu hình',
      );
    }
  }

  private async call<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'x-client-id': this.clientId,
          'x-api-key': this.apiKey,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error({ err: error, path, msg: 'payos.unreachable' });
      throw new BadGatewayException('Không kết nối được tới PayOS');
    }
    const envelope = (await response
      .json()
      .catch(() => ({}))) as PayosEnvelope<T>;
    if (!response.ok || envelope.code !== '00' || !envelope.data) {
      this.logger.warn({
        path,
        status: response.status,
        code: envelope.code,
        desc: envelope.desc,
        msg: 'payos.error',
      });
      throw new BadGatewayException(
        `PayOS từ chối yêu cầu: ${envelope.desc ?? `HTTP ${response.status}`}`,
      );
    }
    return envelope.data;
  }
}
