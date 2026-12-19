import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAX_REVIEW_COMMENT = 2000;

/** Trims; a blank comment counts as none. */
const normalizeComment = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateReviewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @IsInt({ message: 'Số sao phải là số nguyên từ 1 đến 5' })
  @Min(1, { message: 'Số sao phải từ 1 đến 5' })
  @Max(5, { message: 'Số sao phải từ 1 đến 5' })
  rating: number;

  @ApiPropertyOptional({
    type: String,
    maxLength: MAX_REVIEW_COMMENT,
    nullable: true,
  })
  @IsOptional()
  @Transform(normalizeComment)
  @IsString()
  @MaxLength(MAX_REVIEW_COMMENT, {
    message: `Nội dung đánh giá tối đa ${MAX_REVIEW_COMMENT} ký tự`,
  })
  comment?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Đơn hàng để gắn "đã mua hàng" (tùy chọn). Bỏ trống thì hệ thống tự tìm đơn đã giao có sản phẩm này.',
  })
  @IsOptional()
  @IsUUID()
  orderId?: string;
}
