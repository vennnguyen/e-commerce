import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import { DashboardService } from './dashboard.service';
import {
  DashboardRangeQueryDto,
  DashboardTopProductsQueryDto,
} from './dto/dashboard-query.dto';

const RANGE_NOTE =
  'Khoảng ngày theo giờ Việt Nam (from, to: YYYY-MM-DD, tính cả hai đầu, tối đa 366 ngày); mặc định 30 ngày gần nhất.';
const REVENUE_NOTE =
  'Doanh thu = đơn đã thanh toán và không bị hủy, tính theo ngày nhận tiền.';

@ApiTags('Dashboard (Admin)')
@ApiBearerAuth()
@RequireRoles(UserRole.ADMIN)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Chỉ số tổng quan (đơn, doanh thu, SP mới…)',
    description: `${RANGE_NOTE} ${REVENUE_NOTE} previous: cùng số ngày ngay trước đó. pendingOrders/toShipOrders: số đơn hiện tại, không theo khoảng ngày.`,
    operationId: 'dashboard_summary',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.summary } })
  summary(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.summary(query);
  }

  @Get('orders-by-day')
  @ApiOperation({
    summary: 'Số đơn theo ngày (loại trừ giỏ draft)',
    description: `${RANGE_NOTE} Mỗi ngày một dòng, kể cả ngày không có đơn.`,
    operationId: 'dashboard_orders_by_day',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.ordersByDay } })
  ordersByDay(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.ordersByDay(query);
  }

  @Get('revenue-by-day')
  @ApiOperation({
    summary: 'Doanh thu đã thanh toán theo ngày',
    description: `${RANGE_NOTE} ${REVENUE_NOTE}`,
    operationId: 'dashboard_revenue_by_day',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.revenueByDay } })
  revenueByDay(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.revenueByDay(query);
  }

  @Get('order-status')
  @ApiOperation({
    summary: 'Phân bổ trạng thái đơn hàng',
    description: `${RANGE_NOTE} Đơn đặt trong khoảng, theo trạng thái hiện tại.`,
    operationId: 'dashboard_order_status',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.orderStatus } })
  orderStatus(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.orderStatus(query);
  }

  @Get('top-products')
  @ApiOperation({
    summary: 'Sản phẩm bán chạy theo doanh thu dòng hàng',
    description: `${RANGE_NOTE} ${REVENUE_NOTE} Doanh thu dòng hàng là trước giảm giá đơn.`,
    operationId: 'dashboard_top_products',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.topProducts } })
  topProducts(@Query() query: DashboardTopProductsQueryDto) {
    return this.dashboardService.topProducts(query);
  }

  @Get('products-created-by-day')
  @ApiOperation({
    summary: 'Sản phẩm mới (theo ngày tạo)',
    description: RANGE_NOTE,
    operationId: 'dashboard_products_created',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.productsCreatedByDay } })
  productsCreatedByDay(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.productsCreatedByDay(query);
  }

  @Get('revenue-by-category')
  @ApiOperation({
    summary: 'Doanh thu theo danh mục',
    description: `${RANGE_NOTE} ${REVENUE_NOTE} Theo danh mục hiện tại của sản phẩm; sản phẩm đã xóa nằm ở categoryId null.`,
    operationId: 'dashboard_revenue_by_category',
  })
  @ApiOkResponse({ schema: { example: ResEx.dashboard.revenueByCategory } })
  revenueByCategory(@Query() query: DashboardRangeQueryDto) {
    return this.dashboardService.revenueByCategory(query);
  }
}
