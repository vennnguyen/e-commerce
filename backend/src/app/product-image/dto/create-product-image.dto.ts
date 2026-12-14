import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Query strings arrive as text, and implicit conversion would turn "false" into
 * true (Boolean("false")). Parse it explicitly.
 */
export const toBoolean = ({
  obj,
  key,
}: {
  obj: Record<string, unknown>;
  key: string;
}): unknown => {
  // `value` has already been through implicit conversion, so read the raw input.
  const value = obj[key];
  if (value === 'true' || value === '1' || value === true) return true;
  if (value === 'false' || value === '0' || value === false) return false;
  return value;
};

export class CreateProductImageDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Biến thể mà ảnh thể hiện (tùy chọn), phải thuộc productId',
  })
  @IsOptional()
  @IsUUID()
  variantId?: string | null;

  @ApiProperty({
    example: 'product-0190.../0190....jpg',
    description:
      'Path ảnh trong storage (không gồm domain), lấy từ `files[].path` của POST /product-image/upload',
  })
  @IsString()
  @MaxLength(1024)
  @Matches(/^(?!https?:\/\/)(?!.*\.\.)[\w\-./]+$/, {
    message: 'imageUrl phải là path trong storage, không phải URL đầy đủ',
  })
  imageUrl: string;

  @ApiPropertyOptional({ example: 'Ảnh chính' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({
    default: false,
    description: 'Ảnh chính của sản phẩm; ảnh chính cũ (nếu có) sẽ bị bỏ cờ',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isPrimary?: boolean;
}
