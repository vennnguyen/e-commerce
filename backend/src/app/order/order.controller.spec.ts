import { Test, TestingModule } from '@nestjs/testing';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { CheckoutController, OrderController } from './order.controller';
import { OrderService } from './order.service';

describe('Order controllers', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      controllers: [OrderController, CheckoutController],
      // SessionAuthService backs AuthGuard.
      providers: [
        { provide: OrderService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();
  });

  it('should be defined', () => {
    expect(module.get(OrderController)).toBeDefined();
    expect(module.get(CheckoutController)).toBeDefined();
  });
});
