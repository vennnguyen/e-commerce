import { Test, TestingModule } from '@nestjs/testing';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { CouponController } from './coupon.controller';
import { CouponService } from './coupon.service';

describe('CouponController', () => {
  let controller: CouponController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CouponController],
      // SessionAuthService backs AuthGuard / RequireRoles.
      providers: [
        { provide: CouponService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get(CouponController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
