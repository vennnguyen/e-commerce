import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import { CreateReviewDto } from './dto/create-review.dto';
import {
  ProductReviewQueryDto,
  ReviewPageQueryDto,
} from './dto/review-query.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewService } from './review.service';

@ApiTags('Đánh giá sản phẩm')
@Controller('product/:productId/reviews')
export class ProductReviewController {
  constructor(
    private readonly reviewService: ReviewService,
    private readonly sessionAuth: SessionAuthService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách review công khai theo sản phẩm',
    description:
      'Không cần đăng nhập. Nếu gửi kèm phiên đăng nhập, `myReview` là đánh giá của chính người xem.',
    operationId: 'product_reviews_list',
  })
  @ApiOkResponse({ schema: { example: ResEx.review.list } })
  async list(
    @Req() request: Request,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Query() query: ProductReviewQueryDto,
  ) {
    const viewer = await this.sessionAuth.resolveAuthenticatedUser(
      request.headers,
    );
    return this.reviewService.listForProduct(productId, query, viewer);
  }
}

@ApiTags('Đánh giá sản phẩm')
@ApiBearerAuth()
@Controller('reviews')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Get()
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Danh sách review (admin)',
    operationId: 'reviews_admin_list',
  })
  @ApiOkResponse({ schema: { example: ResEx.review.adminPage } })
  page(@Query() query: ReviewPageQueryDto) {
    return this.reviewService.page(query);
  }

  @Post()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Tạo review',
    description:
      'Cần tài khoản đã đăng ký, mỗi người một đánh giá cho mỗi sản phẩm. `isVerified` là true khi người viết có đơn đã giao chứa sản phẩm.',
    operationId: 'reviews_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.review.one } })
  create(@CurrentUser() user: User, @Body() dto: CreateReviewDto) {
    return this.reviewService.create(user, dto);
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Cập nhật review',
    description: 'Chỉ người viết.',
    operationId: 'reviews_update',
  })
  @ApiOkResponse({ schema: { example: ResEx.review.one } })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReviewDto,
  ) {
    return this.reviewService.update(user, id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Xóa review (soft delete)',
    description: 'Người viết hoặc admin.',
    operationId: 'reviews_remove',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reviewService.remove(user, id);
  }
}
