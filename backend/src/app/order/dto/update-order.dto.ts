import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAX_ORDER_ITEM_QUANTITY, OrderStatus } from '../order.constants';
import { CreateOrderItemDto, OrderShippingDto } from './create-order.dto';

const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/**
 * Customers may change the address and note while the order is pending.
 * Only admins may change `status`; customers cancel with `DELETE /orders/:id`.
 */
export class UpdateOrderDto extends OrderShippingDto {
  @ApiPropertyOptional({
    enum: Object.values(OrderStatus),
    description:
      '[Admin] pending → confirmed → shipping → delivered; pending/confirmed → cancelled',
  })
  @IsOptional()
  @IsIn(Object.values(OrderStatus))
  status?: OrderStatus;

  @ApiPropertyOptional({ description: 'Lý do khi hủy đơn', maxLength: 500 })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  cancelReason?: string | null;
}

export class AddOrderItemDto extends CreateOrderItemDto {}

export class UpdateOrderItemDto {
  @ApiProperty({ example: 2, minimum: 1, maximum: MAX_ORDER_ITEM_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(MAX_ORDER_ITEM_QUANTITY)
  quantity: number;
}
