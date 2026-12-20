import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import {
  ProductTranslationsBatchQueryDto,
  UpsertCategoryTranslationDto,
  UpsertProductAttributeTranslationDto,
  UpsertProductContentDto,
  UpsertProductOptionTranslationDto,
  UpsertProductOptionValueTranslationDto,
  UpsertProductTranslationDto,
  UpsertProductTranslationsBulkDto,
} from './dto/translation.dto';
import { TranslationService } from './translation.service';

const REMOVED = { schema: { example: { success: true } } };

/** Reading translations is public, as in the spec; writing is for admins. */
@ApiTags('Đa ngôn ngữ (i18n)')
@Controller('i18n')
export class TranslationController {
  constructor(private readonly translations: TranslationService) {}

  // --- categories ---

  @Get('categories/:categoryId/translations')
  @ApiOperation({
    summary: 'Danh sách bản dịch của danh mục',
    operationId: 'i18n_category_translations_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.category] } })
  listCategory(@Param('categoryId', ParseUUIDPipe) id: string) {
    return this.translations.list('category', id);
  }

  @Get('categories/:categoryId/translations/:locale')
  @ApiOperation({
    summary: 'Chi tiết bản dịch danh mục theo locale',
    operationId: 'i18n_category_translation_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.category } })
  getCategory(
    @Param('categoryId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.get('category', id, locale);
  }

  @Put('categories/:categoryId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật bản dịch danh mục',
    operationId: 'i18n_category_translation_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.category } })
  upsertCategory(
    @Param('categoryId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertCategoryTranslationDto,
  ) {
    return this.translations.upsert('category', id, locale, dto);
  }

  @Delete('categories/:categoryId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa bản dịch danh mục',
    operationId: 'i18n_category_translation_remove',
  })
  @ApiOkResponse(REMOVED)
  removeCategory(
    @Param('categoryId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.remove('category', id, locale);
  }

  // --- products ---

  @Get('products/translations/batch')
  @ApiOperation({
    summary: 'Lấy bản dịch nhiều sản phẩm theo locale (catalog)',
    description:
      'Tối đa 100 id. Sản phẩm chưa có bản dịch thì không có trong kết quả.',
    operationId: 'i18n_product_translations_batch',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.product] } })
  productBatch(@Query() query: ProductTranslationsBatchQueryDto) {
    return this.translations.productBatch(query);
  }

  @Get('products/:productId/translations')
  @ApiOperation({
    summary: 'Danh sách bản dịch của sản phẩm',
    operationId: 'i18n_product_translations_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.product] } })
  listProduct(@Param('productId', ParseUUIDPipe) id: string) {
    return this.translations.list('product', id);
  }

  @Put('products/:productId/translations')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật nhiều bản dịch sản phẩm cùng lúc',
    operationId: 'i18n_product_translations_upsert_bulk',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.product] } })
  upsertProductBulk(
    @Param('productId', ParseUUIDPipe) id: string,
    @Body() dto: UpsertProductTranslationsBulkDto,
  ) {
    return this.translations.upsertProductBulk(id, dto);
  }

  @Get('products/:productId/translations/:locale')
  @ApiOperation({
    summary: 'Chi tiết bản dịch sản phẩm theo locale',
    operationId: 'i18n_product_translation_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.product } })
  getProduct(
    @Param('productId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.get('product', id, locale);
  }

  @Put('products/:productId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật bản dịch sản phẩm',
    operationId: 'i18n_product_translation_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.product } })
  upsertProduct(
    @Param('productId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertProductTranslationDto,
  ) {
    return this.translations.upsert('product', id, locale, dto);
  }

  @Delete('products/:productId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa bản dịch sản phẩm',
    operationId: 'i18n_product_translation_remove',
  })
  @ApiOkResponse(REMOVED)
  removeProduct(
    @Param('productId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.remove('product', id, locale);
  }

  @Get('products/:productId/content/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Mọi văn bản của sản phẩm kèm bản dịch (admin)',
    description:
      'Ngoài spec gốc: gom sản phẩm, tùy chọn, giá trị và thông số cho form dịch, thay cho hàng chục request.',
    operationId: 'i18n_product_content_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.content } })
  getProductContent(
    @Param('productId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.getProductContent(id, locale);
  }

  @Put('products/:productId/content/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Lưu mọi bản dịch của sản phẩm trong một lần (admin)',
    description:
      'Ngoài spec gốc. Mục để trống hết thì xóa bản dịch; mục không gửi thì giữ nguyên.',
    operationId: 'i18n_product_content_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.content } })
  saveProductContent(
    @Param('productId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertProductContentDto,
  ) {
    return this.translations.saveProductContent(id, locale, dto);
  }

  // --- options ---

  @Get('product-options/:optionId/translations')
  @ApiOperation({
    summary: 'Danh sách bản dịch của product option',
    operationId: 'i18n_product_option_translations_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.option] } })
  listOption(@Param('optionId', ParseUUIDPipe) id: string) {
    return this.translations.list('option', id);
  }

  @Put('product-options/:optionId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật bản dịch product option',
    operationId: 'i18n_product_option_translation_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.option } })
  upsertOption(
    @Param('optionId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertProductOptionTranslationDto,
  ) {
    return this.translations.upsert('option', id, locale, dto);
  }

  @Delete('product-options/:optionId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa bản dịch product option',
    operationId: 'i18n_product_option_translation_remove',
  })
  @ApiOkResponse(REMOVED)
  removeOption(
    @Param('optionId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.remove('option', id, locale);
  }

  // --- option values ---

  @Get('product-option-values/:optionValueId/translations')
  @ApiOperation({
    summary: 'Danh sách bản dịch của product option value',
    operationId: 'i18n_product_option_value_translations_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.optionValue] } })
  listOptionValue(@Param('optionValueId', ParseUUIDPipe) id: string) {
    return this.translations.list('optionValue', id);
  }

  @Put('product-option-values/:optionValueId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật bản dịch product option value',
    operationId: 'i18n_product_option_value_translation_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.optionValue } })
  upsertOptionValue(
    @Param('optionValueId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertProductOptionValueTranslationDto,
  ) {
    return this.translations.upsert('optionValue', id, locale, dto);
  }

  @Delete('product-option-values/:optionValueId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa bản dịch product option value',
    operationId: 'i18n_product_option_value_translation_remove',
  })
  @ApiOkResponse(REMOVED)
  removeOptionValue(
    @Param('optionValueId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.remove('optionValue', id, locale);
  }

  // --- attributes ---

  @Get('product-attributes/:attributeId/translations')
  @ApiOperation({
    summary: 'Danh sách bản dịch của product attribute',
    operationId: 'i18n_product_attribute_translations_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.attribute] } })
  listAttribute(@Param('attributeId', ParseUUIDPipe) id: string) {
    return this.translations.list('attribute', id);
  }

  @Put('product-attributes/:attributeId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo/cập nhật bản dịch product attribute',
    operationId: 'i18n_product_attribute_translation_upsert',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.attribute } })
  upsertAttribute(
    @Param('attributeId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
    @Body() dto: UpsertProductAttributeTranslationDto,
  ) {
    return this.translations.upsert('attribute', id, locale, dto);
  }

  @Delete('product-attributes/:attributeId/translations/:locale')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa bản dịch product attribute',
    operationId: 'i18n_product_attribute_translation_remove',
  })
  @ApiOkResponse(REMOVED)
  removeAttribute(
    @Param('attributeId', ParseUUIDPipe) id: string,
    @Param('locale') locale: string,
  ) {
    return this.translations.remove('attribute', id, locale);
  }
}
