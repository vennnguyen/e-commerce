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
import { ApplyCouponDto } from 'src/app/coupon/dto/coupon-query.dto';
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { ResEx } from 'src/swagger/response-examples';
import { CheckoutDto, CreateOrderDto } from './dto/create-order.dto';
import { OrderPageQueryDto } from './dto/order-query.dto';
import {
  AddOrderItemDto,
  UpdateOrderDto,
  UpdateOrderItemDto,
} from './dto/update-order.dto';
import { OrderService } from './order.service';

/**
 * Orders need a registered account (guests get 403). Customers see and
 * change only their own orders; admins see all and move them through
 * their statuses.
 */
@ApiTags('Đơn hàng & giỏ (Orders)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @ApiOperation({
    summary: 'Tạo đơn hàng / giỏ mới',
    description:
      'Mua ngay từ danh sách sản phẩm (không qua giỏ). Người nhận lấy từ sổ địa chỉ (addressId, mặc định là địa chỉ mặc định). Trừ kho ngay khi đặt.',
    operationId: 'order_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.order.one } })
  create(@CurrentUser() user: User, @Body() dto: CreateOrderDto) {
    return this.orderService.create(user, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách đơn hàng của user hiện tại',
    description: 'Tối đa 100 đơn mới nhất; dùng /orders/page để phân trang.',
    operationId: 'order_find_all',
  })
  @ApiOkResponse({ schema: { example: [ResEx.order.summary] } })
  findAll(@CurrentUser() user: User) {
    return this.orderService.listMine(user);
  }

  @Get('page')
  @ApiOperation({
    summary: 'Danh sách đơn có phân trang (theo role)',
    description:
      'Admin thấy mọi đơn, mỗi đơn kèm customerName và customerPhone; khách hàng chỉ thấy đơn của mình.',
    operationId: 'order_find_page',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.page } })
  page(@CurrentUser() user: User, @Query() query: OrderPageQueryDto) {
    return this.orderService.page(user, query);
  }

  @Post(':id/coupon')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Áp dụng mã giảm giá cho đơn',
    description: 'Chỉ khi đơn đang chờ xác nhận và chưa bắt đầu thanh toán.',
    operationId: 'order_apply_coupon',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.one } })
  applyCoupon(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplyCouponDto,
  ) {
    return this.orderService.applyCoupon(user, id, dto.code);
  }

  @Delete(':id/coupon')
  @ApiOperation({
    summary: 'Gỡ mã giảm giá khỏi đơn',
    operationId: 'order_remove_coupon',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.one } })
  removeCoupon(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orderService.removeCoupon(user, id);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Chi tiết đơn hàng theo id',
    operationId: 'order_find_one',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.one } })
  findOne(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.orderService.findOne(user, id);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Cập nhật đơn hàng',
    description:
      'Khách hàng: đổi địa chỉ (addressId) / ghi chú khi đơn đang chờ xác nhận. Admin: thêm đổi trạng thái.',
    operationId: 'order_update',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.one } })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderDto,
  ) {
    return this.orderService.update(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa đơn hàng',
    description:
      'Hủy đơn (không xóa dữ liệu): hoàn kho và trả lượt mã giảm giá. Chỉ với đơn chờ xác nhận hoặc đã xác nhận.',
    operationId: 'order_remove',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.orderService.cancel(user, id);
  }

  @Get(':id/detailed')
  @ApiOperation({
    summary: 'Chi tiết đơn đầy đủ (line items, v.v.)',
    operationId: 'order_find_one_detailed',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.detailed } })
  findDetailed(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orderService.findDetailed(user, id);
  }

  @Post(':id/items')
  @ApiOperation({
    summary: 'Thêm dòng hàng vào đơn',
    operationId: 'order_add_item',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.order.item } })
  addItem(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddOrderItemDto,
  ) {
    return this.orderService.addItem(user, id, dto);
  }

  @Put(':id/items/:itemId')
  @ApiOperation({
    summary: 'Cập nhật dòng hàng trong đơn',
    operationId: 'order_update_item',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.item } })
  updateItem(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateOrderItemDto,
  ) {
    return this.orderService.updateItem(user, id, itemId, dto);
  }

  @Delete(':id/items/:itemId')
  @ApiOperation({
    summary: 'Xóa dòng hàng khỏi đơn',
    operationId: 'order_remove_item',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  removeItem(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    return this.orderService.removeItem(user, id, itemId);
  }
}

/** `POST /cart/checkout` lives here so CartModule need not depend on orders. */
@ApiTags('Giỏ hàng (Cart)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('cart')
export class CheckoutController {
  constructor(private readonly orderService: OrderService) {}

  @Post('checkout')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Chuyển giỏ thành đơn hàng',
    description:
      'Đặt toàn bộ giỏ (kèm mã giảm giá đang áp dụng), trừ kho, rồi làm trống giỏ. Cần tài khoản đã đăng ký và một địa chỉ giao hàng.',
    operationId: 'cart_checkout',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.one } })
  checkout(@CurrentUser() user: User, @Body() dto: CheckoutDto) {
    return this.orderService.checkout(user, dto);
  }
}
