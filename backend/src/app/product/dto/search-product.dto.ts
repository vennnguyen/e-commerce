import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// Literal values let Swagger emit metadata without importing the source file.
export const SortBy = {
  RELEVANCE: 'relevance',
  PRICE_ASC: 'price_asc',
  PRICE_DESC: 'price_desc',
  RATING_DESC: 'rating_desc',
  POPULAR: 'popular',
  NAME_ASC: 'name_asc',
  NAME_DESC: 'name_desc',
  CREATED_DESC: 'created_desc',
} as const;

export type SortBy = (typeof SortBy)[keyof typeof SortBy];

const toBoolean = ({
  obj,
  key,
}: {
  obj?: Record<string, unknown>;
  key: string;
}): boolean | undefined => {
  const value = obj?.[key];
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return undefined;
};

const toNumber = ({ value }: { value: any }): number | undefined => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }

  const num = Number(value);
  return isNaN(num) ? undefined : num;
};

export class SearchProductDto {
  @IsOptional()
  @IsString()
  query?: string;

  @IsOptional()
  @Transform(toNumber)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Transform(toNumber)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    description:
      'Lọc theo danh mục. Bao gồm cả sản phẩm thuộc danh mục con (subcategory).',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @Transform(toNumber)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Transform(toNumber)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsEnum(SortBy)
  sortBy?: SortBy = SortBy.RELEVANCE;

  @ApiPropertyOptional({
    example: 'en',
    description:
      'Mã ngôn ngữ của tên và mô tả trả về. `query` tìm cả trong bản dịch này.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;
}
