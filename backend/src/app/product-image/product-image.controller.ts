import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import { CreateProductImageDto } from './dto/create-product-image.dto';
import { UpdateProductImageDto } from './dto/update-product-image.dto';
import {
  ImageFilesBodyDto,
  UploadAndCreateProductImageQueryDto,
  UploadProductImageQueryDto,
} from './dto/upload-product-image.dto';
import { ImageFilesInterceptor } from './image-files.interceptor';
import type { UploadedImageFile } from './image-file.util';
import { ProductImageService } from './product-image.service';

@ApiTags('Ảnh sản phẩm (Product image)')
@Controller('product-image')
export class ProductImageController {
  constructor(private readonly productImageService: ProductImageService) {}

  @Post('upload')
  @ApiOperation({
    summary: 'Upload nhiều file ảnh (multipart)',
    operationId: 'product_image_upload',
  })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    type: ImageFilesBodyDto,
    description:
      'FormData: field `files` (mảng file). Không phải JSON; dùng multipart.',
  })
  @ApiCreatedResponse({
    description: 'Ví dụ phản hồi JSON',
    schema: { example: ResEx.productImage.upload },
  })
  @RequireRoles(UserRole.ADMIN)
  @UseInterceptors(ImageFilesInterceptor)
  upload(
    @UploadedFiles() files: UploadedImageFile[],
    @Query() query: UploadProductImageQueryDto,
  ) {
    return this.productImageService.upload(files, query);
  }

  @Post('upload-and-create')
  @ApiOperation({
    summary: 'Upload ảnh và tạo bản ghi DB cho sản phẩm',
    operationId: 'product_image_upload_and_create',
  })
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    type: ImageFilesBodyDto,
    description:
      'FormData: field `files`. Query `productId` bắt buộc. Không phải JSON.',
  })
  @ApiCreatedResponse({
    description: 'Ví dụ phản hồi (mảng bản ghi ảnh)',
    schema: { example: [ResEx.productImage.one] },
  })
  @RequireRoles(UserRole.ADMIN)
  @UseInterceptors(ImageFilesInterceptor)
  uploadAndCreate(
    @UploadedFiles() files: UploadedImageFile[],
    @Query() query: UploadAndCreateProductImageQueryDto,
  ) {
    return this.productImageService.uploadAndCreate(files, query);
  }

  @Post()
  @ApiOperation({
    summary: 'Tạo bản ghi ảnh sản phẩm',
    description:
      'Dùng sau POST /product-image/upload: `imageUrl` là `files[].path`.',
    operationId: 'product_image_create',
  })
  @ApiBearerAuth()
  @ApiCreatedResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.productImage.one },
  })
  @RequireRoles(UserRole.ADMIN)
  create(@Body() dto: CreateProductImageDto) {
    return this.productImageService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách tất cả ảnh',
    operationId: 'product_image_find_all',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: [ResEx.productImage.one] },
  })
  findAll() {
    return this.productImageService.findAll();
  }

  @Get('product/:productId')
  @ApiOperation({
    summary: 'Ảnh theo productId',
    operationId: 'product_image_find_by_product',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: [ResEx.productImage.one] },
  })
  findByProduct(@Param('productId', ParseUUIDPipe) productId: string) {
    return this.productImageService.findByProduct(productId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Chi tiết một ảnh theo id',
    operationId: 'product_image_find_one',
  })
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.productImage.one },
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productImageService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật metadata ảnh',
    operationId: 'product_image_update',
  })
  @ApiBearerAuth()
  @ApiOkResponse({
    description: 'Ví dụ phản hồi',
    schema: { example: ResEx.productImage.one },
  })
  @RequireRoles(UserRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductImageDto,
  ) {
    return this.productImageService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Xóa ảnh',
    description:
      'Xóa bản ghi và file trong storage. Nếu là ảnh chính, ảnh kế tiếp trở thành ảnh chính.',
    operationId: 'product_image_remove',
  })
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: 'Xóa thành công — không có body (204)' })
  @RequireRoles(UserRole.ADMIN)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.productImageService.remove(id);
  }
}
