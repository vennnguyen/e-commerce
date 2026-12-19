import { Test } from '@nestjs/testing';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { FavoriteController } from './favorite.controller';
import { FavoriteService } from './favorite.service';

describe('FavoriteController', () => {
  it('should be defined', async () => {
    const module = await Test.createTestingModule({
      controllers: [FavoriteController],
      providers: [
        { provide: FavoriteService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();
    expect(module.get(FavoriteController)).toBeDefined();
  });
});
