import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { toBoolean } from './create-product-image.dto';

export class UploadProductImageQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Gắn ảnh với product id (tùy chọn): file được lưu dưới thư mục của sản phẩm',
  })
  @IsOptional()
  @IsUUID()
  productId?: string;
}

export class UploadAndCreateProductImageQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Biến thể của sản phẩm (tùy chọn)',
  })
  @IsOptional()
  @IsUUID()
  variantId?: string;

  @ApiPropertyOptional({ description: 'Áp dụng cho mọi ảnh trong lần tải này' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;

  @ApiPropertyOptional({
    example: 0,
    description:
      'Thứ tự của ảnh đầu tiên; các ảnh sau tăng dần. Mặc định: nối tiếp ảnh hiện có',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({
    description:
      'Đặt ảnh đầu tiên làm ảnh chính. Nếu sản phẩm chưa có ảnh chính, ảnh đầu tiên luôn được đặt làm ảnh chính',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isPrimary?: boolean;
}

/** Swagger body for the two multipart endpoints. */
export class ImageFilesBodyDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'string', format: 'binary' },
    description: 'JPEG, PNG, GIF, WebP — tối đa 10 file, mỗi file ≤ 5MB',
  })
  files: unknown[];
}
