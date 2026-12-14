import { Test, TestingModule } from '@nestjs/testing';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';
import { ProductSearchService } from './product-search.service';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

describe('ProductController', () => {
  let controller: ProductController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductController],
      // The real services need TypeORM repositories; mock them out.
      // SessionAuthService is required by AuthGuard (via @RequireRoles).
      providers: [
        { provide: ProductService, useValue: {} },
        { provide: ProductSearchService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();

    controller = module.get<ProductController>(ProductController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
