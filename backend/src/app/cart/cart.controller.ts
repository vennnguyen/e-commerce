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
import { AuthGuard } from 'src/core/guards/auth.guard';
import { ResEx } from 'src/swagger/response-examples';
import { ApplyCouponDto } from 'src/app/coupon/dto/coupon-query.dto';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart-item.dto';
import { CartService } from './cart.service';

/**
 * Every visitor has a session (guests get an anonymous user from better-auth),
 * so the cart only needs `AuthGuard`, not a registered account.
 */
@ApiTags('Giỏ hàng (Cart)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({
    summary: 'Lấy giỏ hàng hiện tại (tạo mới nếu chưa có)',
    operationId: 'cart_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.view } })
  get(@CurrentUser() user: User) {
    return this.cartService.getCart(user.id);
  }

  @Post('items')
  @ApiOperation({
    summary: 'Thêm sản phẩm vào giỏ',
    description:
      'Cộng dồn nếu dòng hàng (sản phẩm + phiên bản) đã có. Trả về cả giỏ hàng.',
    operationId: 'cart_add_item',
  })
  @ApiCreatedResponse({
    description: 'Dòng hàng đã thêm',
    schema: { example: ResEx.cart.view },
  })
  addItem(@CurrentUser() user: User, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.id, dto);
  }

  @Put('items/:itemId')
  @ApiOperation({
    summary: 'Cập nhật số lượng dòng hàng',
    operationId: 'cart_update_item',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.view } })
  updateItem(
    @CurrentUser() user: User,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(user.id, itemId, dto);
  }

  @Delete('items/:itemId')
  @ApiOperation({
    summary: 'Xóa dòng hàng khỏi giỏ',
    operationId: 'cart_remove_item',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.view } })
  removeItem(
    @CurrentUser() user: User,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.cartService.removeItem(user.id, itemId);
  }

  @Post('coupon')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Áp dụng mã giảm giá',
    description:
      'Thay mã đang áp dụng (nếu có). Mã không dùng được cho giỏ hiện tại trả 400 kèm lý do.',
    operationId: 'cart_apply_coupon',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.view } })
  applyCoupon(@CurrentUser() user: User, @Body() dto: ApplyCouponDto) {
    return this.cartService.applyCoupon(user.id, dto);
  }

  @Delete('coupon')
  @ApiOperation({
    summary: 'Gỡ mã giảm giá',
    operationId: 'cart_remove_coupon',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.view } })
  removeCoupon(@CurrentUser() user: User) {
    return this.cartService.removeCoupon(user.id);
  }
}
