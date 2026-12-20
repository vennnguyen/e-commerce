import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SearchProductDto } from 'src/app/product/dto/search-product.dto';
import { ResEx } from 'src/swagger/response-examples';
import { SuggestElkProductDto } from './dto/suggest-elk-product.dto';
import { ElkProductService } from './elk-product.service';

@ApiTags('Sản phẩm — Elasticsearch (ELK)')
@Controller('elk-product')
export class ElkProductController {
  constructor(private readonly elkProductService: ElkProductService) {}

  @Get('search')
  @ApiOperation({
    summary: 'Tìm kiếm sản phẩm qua Elasticsearch',
    description:
      'Không phân biệt dấu, chấp nhận gõ sai nhẹ và gõ dở từ, tìm trong mọi ngôn ngữ. Khi Elasticsearch không hoạt động, kết quả đến từ PostgreSQL.',
    operationId: 'elk_product_search',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi (tương tự DB search)',
    schema: { example: ResEx.product.search },
  })
  search(@Query() { query, ...options }: SearchProductDto) {
    return this.elkProductService.search(query, options);
  }

  @Get('suggest')
  @ApiOperation({
    summary: 'Gợi ý từ khóa (Elasticsearch)',
    operationId: 'elk_product_suggest',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.elkSuggest },
  })
  suggest(@Query() { query, size, locale }: SuggestElkProductDto) {
    return this.elkProductService.suggest(query, size, locale);
  }
}
