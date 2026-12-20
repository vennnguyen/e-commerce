import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SuggestProductDto } from 'src/app/product/dto/suggest-product.dto';

export class SuggestElkProductDto extends SuggestProductDto {
  @ApiPropertyOptional({
    example: 'en',
    description: 'Mã ngôn ngữ của tên sản phẩm trả về.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  locale?: string;
}
