import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CartController } from './cart.controller';
import { InternalCartController } from './internal-cart.controller';
import { CartService } from './cart.service';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

describe('Cart controllers', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      controllers: [CartController, InternalCartController],
      // SessionAuthService backs AuthGuard; ConfigService backs InternalSecretGuard.
      providers: [
        { provide: CartService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
        { provide: ConfigService, useValue: { get: () => 'secret' } },
      ],
    }).compile();
  });

  it('should be defined', () => {
    expect(module.get(CartController)).toBeDefined();
    expect(module.get(InternalCartController)).toBeDefined();
  });
});
