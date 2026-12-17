import { Test, TestingModule } from '@nestjs/testing';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

describe('DashboardController', () => {
  let controller: DashboardController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DashboardController],
      // SessionAuthService backs RequireRoles.
      providers: [
        { provide: DashboardService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get(DashboardController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
