import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CONFIG_SOURCES,
  type ConfigSource,
  type Messages,
} from 'src/app/i18n/i18n.constants';
import { trimText } from './trim-text';

export class CreateLocaleDto {
  @ApiProperty({ example: 'en', description: 'Mã ISO 639: 2-3 chữ thường' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Matches(/^[a-z]{2,3}$/, {
    message: 'Mã ngôn ngữ phải gồm 2-3 chữ cái, ví dụ "en"',
  })
  code: string;

  @ApiProperty({ example: 'English' })
  @Transform(trimText)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: 'English' })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(100)
  nativeName?: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Ngôn ngữ mặc định là ngôn ngữ của nội dung gốc nên không chuyển sang ngôn ngữ khác được.',
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 1, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateLocaleDto extends PartialType(CreateLocaleDto) {}

export class CreateLocaleConfigDto {
  @ApiProperty({ format: 'uuid', description: 'ID locale (bảng locale)' })
  @IsUUID()
  localeId: string;

  @ApiProperty({ enum: CONFIG_SOURCES, example: 'ecommerce-frontend' })
  @IsIn(CONFIG_SOURCES)
  source: ConfigSource;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Văn bản giao diện theo từng source, chỉ cần các khóa muốn ghi đè',
    example: { header: { home: 'Trang chủ' } },
  })
  @IsObject()
  configJson: Messages;
}

export class UpdateLocaleConfigDto extends PartialType(CreateLocaleConfigDto) {}

export class LocaleConfigQueryDto {
  @ApiPropertyOptional({ enum: CONFIG_SOURCES })
  @IsOptional()
  @IsIn(CONFIG_SOURCES)
  source?: ConfigSource;

  @ApiPropertyOptional({ example: 'vi' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;
}
