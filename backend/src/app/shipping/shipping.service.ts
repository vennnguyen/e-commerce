import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Flat-rate shipping: `SHIPPING_FLAT_FEE` per order, free once the goods
 * total after discount reaches `SHIPPING_FREE_THRESHOLD`.
 */
@Injectable()
export class ShippingService {
  private readonly flatFee: number;
  private readonly freeThreshold: number;

  constructor(config: ConfigService) {
    this.flatFee = Number(config.get('SHIPPING_FLAT_FEE') ?? 30000);
    this.freeThreshold = Number(
      config.get('SHIPPING_FREE_THRESHOLD') ?? 500000,
    );
  }

  /** `goodsTotal` is the subtotal minus the discount; empty orders ship free. */
  fee(goodsTotal: number, hasItems = true): number {
    if (!hasItems) return 0;
    return goodsTotal >= this.freeThreshold ? 0 : this.flatFee;
  }

  get policy() {
    return { flatFee: this.flatFee, freeThreshold: this.freeThreshold };
  }
}
