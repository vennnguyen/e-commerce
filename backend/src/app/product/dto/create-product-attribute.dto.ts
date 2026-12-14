import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateProductAttributeDto {
  @ApiProperty({ example: 'Chip' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  key: string;

  @ApiProperty({ example: 'A18 Pro' })
  @IsString()
  @IsNotEmpty()
  value: string;

  @ApiProperty({ example: 'Cấu hình', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  group?: string;

  @ApiProperty({ example: 0, required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiProperty({ example: false, required: false })
  @IsOptional()
  @IsBoolean()
  isFilterable?: boolean;
}
