import { Test, TestingModule } from '@nestjs/testing';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { AddressService } from 'src/app/address/address.service';
import { OrderService } from 'src/app/order/order.service';
import { UserController } from 'src/app/user/user.controller';
import { UserService } from 'src/app/user/user.service';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

describe('Profile and user controllers', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      controllers: [ProfileController, UserController],
      // SessionAuthService is required by AuthGuard.
      providers: [
        { provide: ProfileService, useValue: {} },
        { provide: AddressService, useValue: {} },
        { provide: OrderService, useValue: {} },
        { provide: UserService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();
  });

  it('should be defined', () => {
    expect(module.get(ProfileController)).toBeDefined();
    expect(module.get(UserController)).toBeDefined();
  });
});
