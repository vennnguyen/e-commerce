import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { trimText, trimToNull } from './trim-text';

export class UpsertCategoryTranslationDto {
  @ApiProperty({ example: 'Electronics' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ type: String, example: 'All electronic devices' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class UpsertProductTranslationDto {
  @ApiProperty({ example: 'iPhone 15 Pro' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ type: String, example: 'Latest Apple flagship' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  shortDescription?: string | null;

  @ApiPropertyOptional({ type: String })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class ProductTranslationBulkItemDto extends UpsertProductTranslationDto {
  @ApiProperty({
    example: 'en',
    description: 'Mã locale (bảng locale), ví dụ en, ja, ko',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  locale: string;
}

export class UpsertProductTranslationsBulkDto {
  @ApiProperty({ type: [ProductTranslationBulkItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ProductTranslationBulkItemDto)
  items: ProductTranslationBulkItemDto[];
}

export class UpsertProductOptionTranslationDto {
  @ApiProperty({ example: 'Color' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;
}

export class UpsertProductOptionValueTranslationDto {
  @ApiProperty({ example: 'Black' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  label: string;
}

export class UpsertProductAttributeTranslationDto {
  @ApiProperty({ example: 'Chip' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  key: string;

  @ApiProperty({ example: 'A16 Bionic' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  value: string;

  @ApiPropertyOptional({ type: String, example: 'Specifications' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  group?: string | null;
}

export class ProductTranslationsBatchQueryDto {
  @ApiProperty({ type: String, description: 'Các id, cách nhau bởi dấu phẩy' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? [...new Set(value.split(',').map((id) => id.trim()))].filter(Boolean)
      : value,
  )
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids: string[];

  @ApiProperty({ example: 'en' })
  @IsString()
  @MaxLength(20)
  locale: string;
}

// --- every text of one product at once (not in the spec) ---

export class ProductTextsDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  shortDescription?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class OptionTextDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Color' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string | null;
}

export class OptionValueTextDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Black' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  label?: string | null;
}

export class AttributeTextDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Battery' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  key?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '5,000 mAh' })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  value?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  group?: string | null;
}

/** An entry whose texts are all blank loses its translation. */
export class UpsertProductContentDto {
  @ApiProperty({ type: ProductTextsDto })
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => ProductTextsDto)
  product: ProductTextsDto;

  @ApiProperty({ type: [OptionTextDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OptionTextDto)
  options: OptionTextDto[];

  @ApiProperty({ type: [OptionValueTextDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => OptionValueTextDto)
  optionValues: OptionValueTextDto[];

  @ApiProperty({ type: [AttributeTextDto] })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => AttributeTextDto)
  attributes: AttributeTextDto[];
}
