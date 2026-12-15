import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  COUPON_CODE_PATTERN,
  normalizeCouponCode,
} from 'src/app/coupon/dto/create-coupon.dto';
import { MAX_ORDER_ITEM_QUANTITY, MAX_ORDER_LINES } from '../order.constants';

const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export class CreateOrderItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Bắt buộc với sản phẩm có biến thể',
  })
  @IsOptional()
  @IsUUID()
  variantId?: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: MAX_ORDER_ITEM_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(MAX_ORDER_ITEM_QUANTITY)
  quantity: number;
}

/** Shipping details shared by `POST /orders` and `POST /cart/checkout`. */
export class OrderShippingDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Địa chỉ trong sổ địa chỉ của tài khoản; bỏ trống để dùng địa chỉ mặc định',
  })
  @IsOptional()
  @IsUUID()
  addressId?: string;

  @ApiPropertyOptional({ example: 'Giao giờ hành chính', maxLength: 1000 })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(1000)
  customerNote?: string | null;
}

/**
 * "Buy now": an order straight from a list of items, without the cart.
 * Unlike the reference spec, the recipient comes from the address book
 * (`addressId`), not free-text customer fields.
 */
export class CreateOrderDto extends OrderShippingDto {
  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ORDER_LINES)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];

  @ApiPropertyOptional({ example: 'SALE10' })
  @IsOptional()
  @Transform(normalizeCouponCode)
  @IsString()
  @Matches(COUPON_CODE_PATTERN, { message: 'Mã giảm giá không hợp lệ' })
  couponCode?: string;
}

/** `POST /cart/checkout`: the cart's lines and coupon become the order. */
export class CheckoutDto extends OrderShippingDto {}
