import { Test, TestingModule } from '@nestjs/testing';
import { ProductImageController } from './product-image.controller';
import { ProductImageService } from './product-image.service';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

describe('ProductImageController', () => {
  let controller: ProductImageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductImageController],
      // The real service needs TypeORM repositories and storage; mock it out.
      // SessionAuthService is required by AuthGuard (via @RequireRoles).
      providers: [
        { provide: ProductImageService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get<ProductImageController>(ProductImageController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
