import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  trimString,
  trimToNull,
  VN_PHONE_MESSAGE,
  VN_PHONE_PATTERN,
} from 'src/app/address/dto/create-address.dto';

export const GENDERS = ['male', 'female', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

/**
 * Every field is optional; `null` clears phone, gender and birthday. Email and
 * password change through better-auth, not here.
 */
export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Văn A', maxLength: 100 })
  @Transform(trimString)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: '0901234567', nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @Matches(VN_PHONE_PATTERN, { message: VN_PHONE_MESSAGE })
  phone?: string | null;

  @ApiPropertyOptional({ enum: GENDERS, nullable: true })
  @IsOptional()
  @IsIn(GENDERS)
  gender?: Gender | null;

  @ApiPropertyOptional({
    example: '2000-01-31',
    nullable: true,
    description: 'YYYY-MM-DD',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày sinh phải có dạng YYYY-MM-DD',
  })
  @IsISO8601({ strict: true }, { message: 'Ngày sinh không hợp lệ' })
  birthday?: string | null;
}
