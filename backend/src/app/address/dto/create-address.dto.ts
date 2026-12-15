import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

/** Vietnamese mobile/landline numbers: 0xxxxxxxxx or +84xxxxxxxxx. */
export const VN_PHONE_PATTERN = /^(0|\+84)\d{9,10}$/;
export const VN_PHONE_MESSAGE = 'Số điện thoại không hợp lệ (vd: 0901234567)';

export const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Empty strings in optional fields mean "no value". */
export const trimToNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

export class CreateAddressDto {
  @ApiProperty({ example: 'Nguyễn Văn A', maxLength: 100 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName: string;

  @ApiProperty({ example: '0901234567' })
  @Transform(trimString)
  @IsString()
  @Matches(VN_PHONE_PATTERN, { message: VN_PHONE_MESSAGE })
  phone: string;

  @ApiProperty({ example: '123 Đường ABC', maxLength: 255 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  addressLine1: string;

  @ApiPropertyOptional({ maxLength: 255, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  addressLine2?: string | null;

  @ApiProperty({ example: 'TP.HCM', maxLength: 100 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @ApiProperty({ example: 'Quận 1', maxLength: 100 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  district: string;

  @ApiProperty({ example: 'Phường Bến Nghé', maxLength: 100 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  ward: string;

  @ApiPropertyOptional({ maxLength: 20, nullable: true })
  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @ApiPropertyOptional({
    default: false,
    description: 'Đặt làm địa chỉ mặc định (địa chỉ đầu tiên luôn là mặc định)',
  })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
