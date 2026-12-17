import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import {
  CreatePaymentDto,
  PaymentPageQueryDto,
  PayosWebhookDto,
  UpdatePaymentStatusDto,
} from './dto/payment.dto';
import { PaymentService } from './payment.service';

/**
 * Cash on delivery and bank transfer through payOS. Customers pay their own
 * orders (guests get 403); admins see every payment and record completed
 * or refunded payments by hand.
 */
@ApiTags('Thanh toán (Payment & PayOS)')
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get('page')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Danh sách thanh toán có phân trang (theo role)',
    description:
      'Admin thấy mọi thanh toán; khách hàng chỉ thấy của mình. Mỗi dòng kèm orderNumber.',
    operationId: 'payment_find_page',
  })
  @ApiOkResponse({
    schema: {
      example: {
        ...ResEx.payment.page,
        data: [{ ...ResEx.payment.one, orderNumber: 'DH261215000042' }],
      },
    },
  })
  page(@CurrentUser() user: User, @Query() query: PaymentPageQueryDto) {
    return this.paymentService.page(user, query);
  }

  @Post()
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Tạo thanh toán cho đơn hàng',
    description:
      'cod: đơn chờ cửa hàng xác nhận, không còn hạn thanh toán. bank_transfer: tạo link PayOS (checkoutUrl, qrCode) hết hạn cùng đơn; 503 khi PayOS chưa cấu hình. Chọn lại sẽ thay thế thanh toán đang chờ; link PayOS còn hạn được trả lại nguyên vẹn.',
    operationId: 'payment_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.payment.one } })
  create(@CurrentUser() user: User, @Body() dto: CreatePaymentDto) {
    return this.paymentService.create(user, dto);
  }

  @Get('return/payos')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Xử lý khi PayOS chuyển khách về (returnUrl / cancelUrl)',
    description:
      'Tham số do PayOS gắn vào URL không có chữ ký, nên trạng thái được hỏi lại PayOS trước khi trả về.',
    operationId: 'payment_payos_return',
  })
  @ApiQuery({ name: 'orderCode', required: true, type: Number })
  @ApiQuery({ name: 'code', required: false })
  @ApiQuery({ name: 'id', required: false })
  @ApiQuery({ name: 'cancel', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiOkResponse({ schema: { example: ResEx.payment.result } })
  payosReturn(
    @CurrentUser() user: User,
    @Query('orderCode') orderCode?: string,
  ) {
    return this.paymentService.payosReturn(user, orderCode);
  }

  @Post('webhook/payos')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Webhook PayOS (xác thực bằng chữ ký)',
    description:
      'PayOS gọi khi có giao dịch. Chữ ký sai trả 400; orderCode không khớp vẫn trả 200 (PayOS gửi dữ liệu mẫu khi đăng ký webhook).',
    operationId: 'payment_payos_webhook',
  })
  @ApiBody({ type: PayosWebhookDto })
  @ApiOkResponse({ schema: { example: ResEx.payment.webhook } })
  // A plain object: payOS may add fields, and the signature is the check.
  payosWebhook(@Body() body: Record<string, unknown>) {
    return this.paymentService.payosWebhook(body);
  }

  @Get(':id/status')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Trạng thái thanh toán',
    description: 'Thanh toán PayOS đang chờ được đối chiếu với PayOS trước.',
    operationId: 'payment_get_status',
  })
  @ApiOkResponse({ schema: { example: ResEx.payment.one } })
  status(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.paymentService.status(user, id);
  }

  @Patch(':id/complete')
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Đánh dấu đã thanh toán (admin)',
    description:
      'Ghi nhận tiền đã nhận (COD đã thu, chuyển khoản đối soát tay). Đơn chuyển sang paid.',
    operationId: 'payment_mark_completed',
  })
  @ApiOkResponse({ schema: { example: ResEx.payment.statusChange } })
  markCompleted(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentStatusDto,
  ) {
    return this.paymentService.markCompleted(id, dto);
  }

  @Patch(':id/refund')
  @RequireRoles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Đánh dấu đã hoàn tiền (admin)',
    description:
      'Chỉ cho thanh toán đã hoàn tất của đơn đã hủy hoặc đã giao. Việc chuyển tiền lại do cửa hàng tự làm.',
    operationId: 'payment_mark_refunded',
  })
  @ApiOkResponse({
    schema: {
      example: {
        ...ResEx.payment.statusChange,
        status: 'refunded',
        order: {
          ...ResEx.payment.statusChange.order,
          status: 'cancelled',
          paymentStatus: 'refunded',
        },
      },
    },
  })
  markRefunded(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentStatusDto,
  ) {
    return this.paymentService.markRefunded(id, dto);
  }

  @Get(':id/detailed')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Chi tiết thanh toán kèm đơn hàng',
    operationId: 'payment_find_one_detailed',
  })
  @ApiOkResponse({ schema: { example: ResEx.payment.detailed } })
  detailed(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.paymentService.detailed(user, id);
  }
}
