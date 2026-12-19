import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ProductReviewController, ReviewController } from './review.controller';
import { ReviewService } from './review.service';

describe('Review controllers', () => {
  it('should be defined', async () => {
    const module = await Test.createTestingModule({
      controllers: [ReviewController, ProductReviewController],
      providers: [
        { provide: ReviewService, useValue: {} },
        { provide: SessionAuthService, useValue: {} },
      ],
    }).compile();
    expect(module.get(ReviewController)).toBeDefined();
    expect(module.get(ProductReviewController)).toBeDefined();
  });
});

describe('review DTOs', () => {
  const productId = '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
  const errors = (body: object) =>
    validateSync(plainToInstance(CreateReviewDto, { productId, ...body })).map(
      (error) => error.property,
    );

  it('accepts whole stars from 1 to 5 only', () => {
    expect(errors({ rating: 1 })).toEqual([]);
    expect(errors({ rating: 5 })).toEqual([]);
    for (const rating of [0, 6, 4.5, undefined]) {
      expect(errors({ rating })).toEqual(['rating']);
    }
  });

  it('trims the comment, turns a blank one into null and limits its length', () => {
    expect(
      plainToInstance(CreateReviewDto, { comment: '  Tốt  ' }).comment,
    ).toBe('Tốt');
    expect(
      plainToInstance(UpdateReviewDto, { comment: '   ' }).comment,
    ).toBeNull();
    expect(errors({ rating: 5, comment: 'x'.repeat(2001) })).toEqual([
      'comment',
    ]);
  });
});
