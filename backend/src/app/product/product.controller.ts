import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  ParseUUIDPipe,
  Query,
  Put,
} from '@nestjs/common';
import { ProductService } from './product.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ResEx } from 'src/swagger/response-examples';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
// import { UserRole } from 'src/shared/types/user-role.enum';
import { ProductSearchService } from 'src/app/product/product-search.service';
import { SearchProductDto } from 'src/app/product/dto/search-product.dto';
import { SuggestProductDto } from 'src/app/product/dto/suggest-product.dto';
import { UserRole } from 'src/shared/types/enum';

const LOCALE_QUERY = {
  name: 'locale',
  required: false,
  description:
    'Mã ngôn ngữ, ví dụ `en`. Phần chưa dịch giữ nguyên văn bản gốc.',
};

@ApiTags('Sản phẩm (Product)')
@Controller('product')
export class ProductController {
  constructor(
    private readonly productService: ProductService,
    private readonly productSearchService: ProductSearchService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Tạo sản phầm',
    operationId: 'product_create',
  })
  @ApiBearerAuth()
  @ApiCreatedResponse({
    description: 'Tạo sản phẩm thành công',
    schema: { example: ResEx.product.one },
  })
  @RequireRoles(UserRole.ADMIN)
  create(@Body() createProductDto: CreateProductDto) {
    return this.productService.create(createProductDto);
  }

  // There is no `GET /product`: as in the reference spec, catalog listing
  // (pagination, category incl. subcategories, price, sort) is `GET /product/search`.
  @Get('search')
  @ApiOperation({
    summary: 'Tìm kiếm / danh sách sản phẩm (PostgreSQL)',
    description:
      'Dùng cho cả trang danh mục: bỏ trống `query` để lấy danh sách. Lọc theo danh mục bao gồm cả danh mục con.',
    operationId: 'product_search',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.search },
  })
  async search(@Query() dto: SearchProductDto) {
    return this.productSearchService.searchProducts(dto.query, {
      page: dto.page,
      limit: dto.limit,
      categoryId: dto.categoryId,
      minPrice: dto.minPrice,
      maxPrice: dto.maxPrice,
      isActive: dto.isActive,
      sortBy: dto.sortBy,
      locale: dto.locale,
    });
  }

  @Get('suggest')
  @ApiOperation({
    summary: 'Gợi ý từ khóa tìm kiếm',
    operationId: 'product_suggest',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.suggest },
  })
  async suggest(@Query() dto: SuggestProductDto) {
    return this.productSearchService.suggest(dto.query, dto.size);
  }

  @Get('featured')
  @ApiOperation({
    summary: 'Sản phẩm nổi bật',
    operationId: 'product_featured',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.list },
  })
  @ApiQuery({ name: 'limit', required: false, example: 8 })
  @ApiQuery(LOCALE_QUERY)
  async getFeatured(
    @Query('limit') limit?: string,
    @Query('locale') locale?: string,
  ) {
    const limitNum = Math.min(Math.max(parseInt(limit || '8', 10) || 8, 1), 20);
    return this.productSearchService.getFeatured(limitNum, locale);
  }

  @Get('landing')
  @ApiOperation({
    summary: 'Sản phẩm trang landing',
    operationId: 'product_landing',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.list },
  })
  @ApiQuery({ name: 'limit', required: false, example: 8 })
  @ApiQuery(LOCALE_QUERY)
  async getLanding(
    @Query('limit') limit?: string,
    @Query('locale') locale?: string,
  ) {
    const limitNum = Math.min(Math.max(parseInt(limit || '8', 10) || 8, 1), 20);
    return this.productSearchService.getLanding(limitNum, locale);
  }

  @Get(':id/pricing')
  @ApiOperation({
    summary: 'Giá và tồn kho sản phẩm',
    operationId: 'product_find_pricing',
  })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.pricing },
  })
  @RequireRoles(UserRole.ADMIN, UserRole.CUSTOMER, UserRole.UNREGISTER)
  findPricing(@Param('id', ParseUUIDPipe) id: string) {
    return this.productService.findPricing(id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Chi tiết sản phầm',
    operationId: 'product_find_one',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.one },
  })
  @ApiQuery(LOCALE_QUERY)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locale') locale?: string,
  ) {
    const product = await this.productService.getDetail(id, locale);
    void this.productService.incrementView(id);
    return product;
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật sản phẩm',
    operationId: 'product_update',
  })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.product.one },
  })
  @RequireRoles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa sản phẩm',
    operationId: 'product_remove',
  })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: { success: true } },
  })
  @RequireRoles(UserRole.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.productService.remove(id);
  }
}
