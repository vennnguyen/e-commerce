import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import type { User } from 'src/app/user/entities/user.entity';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { ResEx } from 'src/swagger/response-examples';
import { AddFavoriteDto, FavoriteQueryDto } from './dto/favorite.dto';
import { FavoriteService } from './favorite.service';

@ApiTags('Yêu thích sản phẩm')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('favorites')
export class FavoriteController {
  constructor(private readonly favoriteService: FavoriteService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách sản phẩm yêu thích',
    description: 'Cần tài khoản đã đăng ký. Mới lưu xếp trước.',
    operationId: 'favorites_list',
  })
  @ApiOkResponse({ schema: { example: ResEx.product.list } })
  list(@CurrentUser() user: User, @Query() query: FavoriteQueryDto) {
    return this.favoriteService.list(user, query);
  }

  @Get('ids')
  @ApiOperation({
    summary: 'ID sản phẩm đang yêu thích',
    operationId: 'favorites_ids',
  })
  @ApiOkResponse({ schema: { example: ResEx.favorite.ids } })
  ids(@CurrentUser() user: User) {
    return this.favoriteService.ids(user);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm yêu thích', operationId: 'favorites_add' })
  @ApiCreatedResponse({ schema: { example: ResEx.favorite.one } })
  add(@CurrentUser() user: User, @Body() dto: AddFavoriteDto) {
    return this.favoriteService.add(user, dto.productId);
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Bỏ yêu thích', operationId: 'favorites_remove' })
  @ApiOkResponse({ schema: { example: { success: true } } })
  remove(
    @CurrentUser() user: User,
    @Param('productId', ParseUUIDPipe) productId: string,
  ) {
    return this.favoriteService.remove(user, productId);
  }
}
