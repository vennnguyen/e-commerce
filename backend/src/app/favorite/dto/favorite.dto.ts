import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AddFavoriteDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId: string;
}

export class FavoriteQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 12, minimum: 1, maximum: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 12;

  @ApiPropertyOptional({ example: 'en', description: 'Mã ngôn ngữ' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;
}
