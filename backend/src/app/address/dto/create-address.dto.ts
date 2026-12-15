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
import {
  PROVINCE_CODE_PATTERN,
  WARD_CODE_PATTERN,
} from 'src/app/location/province-code.pipe';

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

  /*
   * Province and ward come from GET /locations (codes after the 07/2025
   * reorganization, no district level). The server stores their names in
   * `city` / `ward`; the spec's free-text city/district/ward are not accepted.
   */
  @ApiProperty({
    example: '79',
    description: 'Mã tỉnh/thành phố (GET /locations/provinces)',
  })
  @IsString()
  @Matches(PROVINCE_CODE_PATTERN, {
    message: 'Mã tỉnh/thành phố phải gồm 2 chữ số',
  })
  provinceCode: string;

  @ApiProperty({
    example: '26740',
    description:
      'Mã phường/xã thuộc tỉnh đã chọn (GET /locations/provinces/{code}/wards)',
  })
  @IsString()
  @Matches(WARD_CODE_PATTERN, { message: 'Mã phường/xã phải gồm 5 chữ số' })
  wardCode: string;

  @ApiPropertyOptional({
    maxLength: 20,
    nullable: true,
    description: 'Bỏ trống để dùng mã bưu chính của phường/xã',
  })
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
