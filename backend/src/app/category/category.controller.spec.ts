import { Test, TestingModule } from '@nestjs/testing';
import { CategoryController } from './category.controller';
import { CategoryService } from './category.service';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

describe('CategoryController', () => {
  let controller: CategoryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CategoryController],
      // The real services need TypeORM repositories; mock them out.
      // SessionAuthService is required by AuthGuard (via @RequireRoles).
      providers: [
        { provide: CategoryService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get<CategoryController>(CategoryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
