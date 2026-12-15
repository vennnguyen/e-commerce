import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PinoLogger } from 'nestjs-pino';
import { OrderService } from './order.service';

/** Every minute: cancel unpaid orders past `expiresAt`, releasing stock. */
@Injectable()
export class OrderExpiryService {
  private running = false;

  constructor(
    private readonly orderService: OrderService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OrderExpiryService.name);
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.orderService.expireDue();
    } catch (error) {
      this.logger.error({ err: error, msg: 'order.expire.failed' });
    } finally {
      this.running = false;
    }
  }
}
