import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { COUPON_CODE_PATTERN, normalizeCouponCode } from './create-coupon.dto';

// Implicit conversion turns "false" into true, so read the raw value.
const toBoolean = ({
  obj,
  key,
}: {
  obj?: Record<string, unknown>;
  key: string;
}): boolean | undefined => {
  const value = obj?.[key];
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
};

export class CouponPageQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiPropertyOptional({ description: 'Tìm theo mã hoặc mô tả' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}

export class FeaturedCouponQueryDto {
  @ApiPropertyOptional({ default: 6, minimum: 1, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number = 6;
}

export class ApplyCouponDto {
  @ApiProperty({ example: 'SALE10' })
  @Transform(normalizeCouponCode)
  @IsString()
  @Matches(COUPON_CODE_PATTERN, { message: 'Mã giảm giá không hợp lệ' })
  code: string;
}

export class ValidateCouponDto extends ApplyCouponDto {
  @ApiPropertyOptional({
    example: 500000,
    description:
      'Tổng tiền hàng để tính số tiền giảm; bỏ trống thì chỉ kiểm tra mã còn dùng được không',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  subtotal?: number;
}
