import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const MAX_CART_ITEM_QUANTITY = 99;

export class AddCartItemDto {
  @ApiProperty({
    format: 'uuid',
    example: '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b',
  })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Bắt buộc với sản phẩm có biến thể; bỏ trống với sản phẩm đơn',
  })
  @IsOptional()
  @IsUUID()
  variantId?: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: MAX_CART_ITEM_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(MAX_CART_ITEM_QUANTITY)
  quantity: number;
}

export class UpdateCartItemDto {
  @ApiProperty({ example: 2, minimum: 1, maximum: MAX_CART_ITEM_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(MAX_CART_ITEM_QUANTITY)
  quantity: number;
}

export class MergeCartDto {
  @ApiProperty({
    format: 'uuid',
    description: 'User ẩn danh (khách) có giỏ hàng cần gộp',
  })
  @IsUUID()
  anonymousUserId: string;

  @ApiProperty({ format: 'uuid', description: 'User vừa đăng ký / đăng nhập' })
  @IsUUID()
  userId: string;
}
