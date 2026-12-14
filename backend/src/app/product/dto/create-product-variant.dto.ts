import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateProductVariantDto {
  /** Unique across all variants; used to match variants on update. */
  @ApiProperty({ example: 'SKU-001-BLACK-128' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  sku: string;

  @ApiProperty({ example: 'iphone-15-black-128gb', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  barcode?: string;

  /** Explicit price. Omit to use product price + option value modifiers. */
  @ApiProperty({ example: 26990000, required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiProperty({ example: 28990000, required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  compareAtPrice?: number;

  @ApiProperty({ example: 30, required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  stockQuantity?: number;

  @ApiProperty({ example: 5, required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;

  @ApiProperty({ example: 100, required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @ApiProperty({
    example: 'https://cdn.example.com/variant.jpg',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  imageUrl?: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    example: ['black', '128gb'],
    description:
      'Giá trị kỹ thuật (option value) cho mỗi option của sản phẩm, đúng 1 giá trị/option',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsString({ each: true })
  optionValues: string[];
}
