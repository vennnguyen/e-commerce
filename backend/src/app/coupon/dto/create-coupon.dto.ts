import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CouponDiscountType } from '../entities/coupon.entity';

export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/;
const MAX_MONEY = 1_000_000_000_000;

/** Codes are case-insensitive: trim and upper-case before validating. */
export const normalizeCouponCode = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export class CreateCouponDto {
  @ApiProperty({
    example: 'SALE10',
    description: '3–50 ký tự A-Z, 0-9, "_" hoặc "-"; tự chuyển thành chữ hoa',
  })
  @Transform(normalizeCouponCode)
  @IsString()
  @Matches(COUPON_CODE_PATTERN, {
    message: 'Mã giảm giá gồm 3–50 ký tự chữ, số, "_" hoặc "-"',
  })
  code: string;

  @ApiPropertyOptional({ example: 'Giảm 10% cho đơn từ 500k', nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiProperty({
    enum: Object.values(CouponDiscountType),
    example: CouponDiscountType.PERCENTAGE,
  })
  @IsIn(Object.values(CouponDiscountType))
  discountType: CouponDiscountType;

  @ApiProperty({
    example: 10,
    description: 'Phần trăm (0–100] với percentage, số tiền với fixed_amount',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(MAX_MONEY)
  discountValue: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_MONEY)
  minOrderAmount?: number;

  @ApiPropertyOptional({ example: 50000, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(MAX_MONEY)
  maxDiscountAmount?: number | null;

  @ApiPropertyOptional({
    example: 1000,
    nullable: true,
    description: 'Tổng số lượt dùng; null là không giới hạn',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number | null;

  @ApiPropertyOptional({
    example: 1,
    nullable: true,
    description: 'Số lượt mỗi tài khoản; null là không giới hạn',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimitPerUser?: number | null;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  @IsISO8601({ strict: true })
  validFrom: string;

  @ApiProperty({ example: '2026-12-31T23:59:59.000Z' })
  @IsISO8601({ strict: true })
  validUntil: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
