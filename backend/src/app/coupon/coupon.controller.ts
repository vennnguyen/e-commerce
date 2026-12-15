import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import { CouponService } from './coupon.service';
import {
  CouponPageQueryDto,
  FeaturedCouponQueryDto,
  ValidateCouponDto,
} from './dto/coupon-query.dto';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';

@ApiTags('Mã giảm giá (Coupon)')
@Controller('coupons')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Get('featured')
  @ApiOperation({
    summary: 'Danh sách coupon nổi bật / mới nhất đang hoạt động',
    operationId: 'coupon_featured',
  })
  @ApiOkResponse({ schema: { example: ResEx.coupon.featured } })
  featured(@Query() query: FeaturedCouponQueryDto) {
    return this.couponService.featured(query);
  }

  @Post('validate')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Kiểm tra / xem trước mã coupon',
    description:
      'Mã không dùng được vẫn trả 200 với valid=false và lý do trong message.',
    operationId: 'coupon_validate',
  })
  @ApiOkResponse({ schema: { example: ResEx.coupon.validate } })
  validate(@CurrentUser() user: User, @Body() dto: ValidateCouponDto) {
    return this.couponService.validate(user.id, dto);
  }

  @Get('page')
  @ApiBearerAuth()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Danh sách coupon có phân trang',
    operationId: 'coupon_admin_page',
  })
  @ApiOkResponse({ schema: { example: ResEx.coupon.page } })
  page(@Query() query: CouponPageQueryDto) {
    return this.couponService.page(query);
  }

  @Post()
  @ApiBearerAuth()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Tạo coupon',
    operationId: 'coupon_admin_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.coupon.admin } })
  create(@Body() dto: CreateCouponDto) {
    return this.couponService.create(dto);
  }

  @Get(':id')
  @ApiBearerAuth()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Chi tiết coupon',
    operationId: 'coupon_admin_one',
  })
  @ApiOkResponse({ schema: { example: ResEx.coupon.admin } })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponService.findOne(id);
  }

  @Put(':id')
  @ApiBearerAuth()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Cập nhật coupon',
    operationId: 'coupon_admin_update',
  })
  @ApiOkResponse({ schema: { example: ResEx.coupon.admin } })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCouponDto) {
    return this.couponService.update(id, dto);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: '[Admin] Xóa coupon (soft delete)',
    operationId: 'coupon_admin_remove',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.couponService.remove(id);
  }
}
