import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentMethod } from 'src/app/order/order.constants';
import { PaymentStatus } from '../entities/payment.entity';

const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

/**
 * Chooses how an order is paid. Unlike the reference spec, the customer
 * fields are not taken here: they come from the order's address snapshot.
 */
export class CreatePaymentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  orderId: string;

  @ApiProperty({
    enum: Object.values(PaymentMethod),
    example: PaymentMethod.COD,
    description:
      'Phương thức thanh toán: cod hoặc bank_transfer (PayOS). vnpay/momo/zalopay chưa hỗ trợ.',
  })
  @IsIn(Object.values(PaymentMethod))
  paymentMethod: PaymentMethod;

  @ApiPropertyOptional({
    example: 2450000,
    description: 'Nếu gửi, phải bằng tổng tiền của đơn (chống lệch giá)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount?: number;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

/** Admin: `PATCH /payments/:id/complete|refund`. */
export class UpdatePaymentStatusDto {
  @ApiPropertyOptional({ example: 'FT26349XXXX', maxLength: 255 })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(255)
  transactionId?: string | null;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @Transform(trimToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class PaymentPageQueryDto {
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

  @ApiPropertyOptional({ enum: Object.values(PaymentStatus) })
  @IsOptional()
  @IsIn(Object.values(PaymentStatus))
  status?: PaymentStatus;

  @ApiPropertyOptional({ enum: Object.values(PaymentMethod) })
  @IsOptional()
  @IsIn(Object.values(PaymentMethod))
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  orderId?: string;
}

/** Swagger only: the webhook body is verified by signature, not validated. */
export class PayosWebhookDataDto {
  @ApiProperty() orderCode: number;
  @ApiProperty() amount: number;
  @ApiProperty() description: string;
  @ApiProperty() accountNumber: string;
  @ApiProperty() reference: string;
  @ApiProperty() transactionDateTime: string;
  @ApiProperty() currency: string;
  @ApiProperty() paymentLinkId: string;
  @ApiProperty() code: string;
  @ApiProperty() desc: string;
  @ApiPropertyOptional() counterAccountBankId?: string;
  @ApiPropertyOptional() counterAccountBankName?: string;
  @ApiPropertyOptional() counterAccountName?: string;
  @ApiPropertyOptional() counterAccountNumber?: string;
  @ApiPropertyOptional() virtualAccountName?: string;
  @ApiPropertyOptional() virtualAccountNumber?: string;
}

export class PayosWebhookDto {
  @ApiProperty() code: string;
  @ApiProperty() desc: string;
  @ApiProperty() success: boolean;
  @ApiProperty({ type: PayosWebhookDataDto }) data: PayosWebhookDataDto;
  @ApiProperty({ description: 'Chữ ký xác thực payload' }) signature: string;
}
