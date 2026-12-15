import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { AddressService } from 'src/app/address/address.service';
import { CreateAddressDto } from 'src/app/address/dto/create-address.dto';
import { UpdateAddressDto } from 'src/app/address/dto/update-address.dto';
import { ProfileOrderQueryDto } from 'src/app/order/dto/order-query.dto';
import { OrderService } from 'src/app/order/order.service';
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { requireRegistered } from 'src/shared/helpers/require-registered';
import { ResEx } from 'src/swagger/response-examples';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileService } from './profile.service';

/** Guests (anonymous users) have a session but no profile or address book. */
const registered = (user: User) =>
  requireRegistered(user, 'Vui lòng đăng ký hoặc đăng nhập để quản lý hồ sơ');

@ApiTags('Hồ sơ & địa chỉ (Profile)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
    private readonly addressService: AddressService,
    private readonly orderService: OrderService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Xem hồ sơ người dùng đang đăng nhập',
    operationId: 'profile_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.profile.one } })
  get(@CurrentUser() user: User) {
    return this.profileService.get(registered(user));
  }

  @Patch()
  @ApiOperation({ summary: 'Cập nhật hồ sơ', operationId: 'profile_update' })
  @ApiOkResponse({ schema: { example: ResEx.profile.one } })
  update(@CurrentUser() user: User, @Body() dto: UpdateProfileDto) {
    return this.profileService.update(registered(user), dto);
  }

  @Get('addresses')
  @ApiOperation({
    summary: 'Danh sách địa chỉ giao hàng',
    operationId: 'profile_list_addresses',
  })
  @ApiOkResponse({ schema: { example: [ResEx.profile.address] } })
  listAddresses(@CurrentUser() user: User) {
    return this.addressService.list(registered(user));
  }

  @Post('addresses')
  @ApiOperation({
    summary: 'Thêm địa chỉ mới',
    operationId: 'profile_create_address',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.profile.address } })
  createAddress(@CurrentUser() user: User, @Body() dto: CreateAddressDto) {
    return this.addressService.create(registered(user), dto);
  }

  @Patch('addresses/:id')
  @ApiOperation({
    summary: 'Cập nhật địa chỉ',
    operationId: 'profile_update_address',
  })
  @ApiOkResponse({ schema: { example: ResEx.profile.address } })
  updateAddress(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addressService.update(registered(user), id, dto);
  }

  @Delete('addresses/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa địa chỉ',
    operationId: 'profile_remove_address',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  removeAddress(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.addressService.remove(registered(user), id);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'Lịch sử đơn hàng (phân trang)',
    operationId: 'profile_order_history',
  })
  @ApiOkResponse({ schema: { example: ResEx.order.history } })
  orders(@CurrentUser() user: User, @Query() query: ProfileOrderQueryDto) {
    return this.orderService.history(registered(user), query);
  }
}
