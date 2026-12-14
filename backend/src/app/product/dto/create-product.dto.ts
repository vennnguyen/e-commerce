import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CreateProductAttributeDto } from './create-product-attribute.dto';
import { CreateProductOptionDto } from './create-product-option.dto';
import { CreateProductVariantDto } from './create-product-variant.dto';

export class CreateProductDto {
  @IsUUID()
  categoryId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsOptional()
  @IsString()
  shortDescription?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  compareAtPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stockQuantity?: number;

  @IsString()
  @IsNotEmpty()
  sku: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  /** Accepted for compatibility with the API spec; always derived from `variants`. */
  @ApiProperty({ required: false, readOnly: true })
  @IsOptional()
  @IsBoolean()
  hasVariants?: boolean;

  /**
   * Options (e.g. color, storage) and their values. Must be sent together
   * with `variants`. On update, matched by `name`; values by `value`.
   */
  @ApiProperty({ type: [CreateProductOptionDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductOptionDto)
  options?: CreateProductOptionDto[];

  /**
   * One entry per sellable combination of option values. On update, matched
   * by `sku`; variants missing from the list are deleted. When non-empty,
   * `hasVariants` is true and `stockQuantity` is the sum of active variants.
   */
  @ApiProperty({ type: [CreateProductVariantDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductVariantDto)
  variants?: CreateProductVariantDto[];

  /** Specifications. On update, the list replaces all existing attributes. */
  @ApiProperty({ type: [CreateProductAttributeDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateProductAttributeDto)
  attributes?: CreateProductAttributeDto[];
}
