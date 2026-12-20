import {
  Controller,
  Get,
  Post,
  Body,
  Put,
  Param,
  Delete,
  ParseUUIDPipe,
  Query,
  Req,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ResEx } from 'src/swagger/response-examples';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { UserRole } from 'src/shared/types/enum';
import { SessionAuthService } from 'src/app/auth/session-auth.service';

const LOCALE_QUERY = {
  name: 'locale',
  required: false,
  description:
    'Mã ngôn ngữ, ví dụ `en`. Phần chưa dịch giữ nguyên văn bản gốc.',
};

@ApiTags('Danh mục (Category)')
@Controller('category')
export class CategoryController {
  constructor(
    private readonly categoryService: CategoryService,
    private readonly sessionAuth: SessionAuthService,
  ) {}

  @Post()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Tạo danh mục', operationId: 'category_create' })
  @ApiResponse({
    description: 'Danh mục được tạo thành công',
    schema: {
      example: ResEx.category.one,
    },
  })
  create(@Body() createCategoryDto: CreateCategoryDto) {
    return this.categoryService.create(createCategoryDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách danh mục',
    operationId: 'category_find_all',
  })
  @ApiQuery({
    name: 'includeInactive',
    required: false,
    description:
      '[Admin] `true`: gồm cả danh mục đang ẩn (cần quyền admin). Mặc định chỉ danh mục đang hiện.',
  })
  @ApiQuery(LOCALE_QUERY)
  @ApiResponse({
    description: 'Danh sách danh mục',
    schema: {
      example: ResEx.category.list,
    },
  })
  async findAll(
    @Req() request: Request,
    @Query('includeInactive') includeInactive?: string,
    @Query('locale') locale?: string,
  ) {
    if (includeInactive !== 'true') {
      return this.categoryService.findAll({ locale });
    }

    // The public list needs no session; only this variant is for admins.
    const user = await this.sessionAuth.resolveAuthenticatedUser(
      request.headers,
    );
    if (!user) {
      throw new UnauthorizedException('Bạn cần đăng nhập để tiếp tục');
    }
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Bạn không có quyền truy cập');
    }
    return this.categoryService.findAll({ includeInactive: true });
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Chi tiết một danh mục',
    operationId: 'category_find_one',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID của danh mục',
  })
  @ApiResponse({
    description: 'Chi tiết danh mục',
    schema: {
      example: ResEx.category.detail,
    },
  })
  @ApiQuery(LOCALE_QUERY)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('locale') locale?: string,
  ) {
    return this.categoryService.findOne(id, locale);
  }

  @Put(':id')
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật danh mục',
    description:
      'Trả về danh mục sau khi cập nhật, kể cả khi vừa ẩn (`isActive: false`). `parentId: null` đưa danh mục lên cấp gốc.',
    operationId: 'category_update',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID của danh mục',
  })
  @ApiResponse({
    description: 'Chi tiết danh mục',
    schema: {
      example: ResEx.category.one,
    },
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ) {
    return this.categoryService.update(id, updateCategoryDto);
  }

  @Delete(':id')
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Xóa danh mục',
    operationId: 'category_remove',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID của danh mục',
  })
  @ApiResponse({
    description: 'Chi tiết danh mục',
    schema: {
      example: { success: true },
    },
  })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoryService.remove(id);
  }
}
