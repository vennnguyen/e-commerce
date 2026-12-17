import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DAY = {
  type: String,
  format: 'date',
  example: '2026-12-01',
} as const;

/** Whole days in Vietnam time; both ends inclusive. */
export class DashboardRangeQueryDto {
  @ApiPropertyOptional({
    ...DAY,
    description: 'Ngày bắt đầu (giờ Việt Nam). Mặc định: 30 ngày trước `to`.',
  })
  @IsOptional()
  @Matches(DAY_PATTERN, { message: 'from phải là ngày YYYY-MM-DD' })
  @IsDateString({ strict: true }, { message: 'from phải là ngày YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({
    ...DAY,
    example: '2026-12-30',
    description: 'Ngày kết thúc (giờ Việt Nam). Mặc định: hôm nay.',
  })
  @IsOptional()
  @Matches(DAY_PATTERN, { message: 'to phải là ngày YYYY-MM-DD' })
  @IsDateString({ strict: true }, { message: 'to phải là ngày YYYY-MM-DD' })
  to?: string;
}

export class DashboardTopProductsQueryDto extends DashboardRangeQueryDto {
  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}
