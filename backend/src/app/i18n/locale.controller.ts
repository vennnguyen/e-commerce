import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SessionAuthService } from 'src/app/auth/session-auth.service';
import { RequireRoles } from 'src/core/decorators/roles-with-guard.decorator';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import {
  CreateLocaleConfigDto,
  CreateLocaleDto,
  LocaleConfigQueryDto,
  UpdateLocaleConfigDto,
  UpdateLocaleDto,
} from './dto/locale.dto';
import { LocaleService } from './locale.service';

@ApiTags('Đa ngôn ngữ (i18n)')
@Controller('i18n')
export class LocaleController {
  constructor(
    private readonly localeService: LocaleService,
    private readonly sessionAuth: SessionAuthService,
  ) {}

  @Get('locales')
  @ApiOperation({
    summary: 'Danh sách locale được hỗ trợ',
    operationId: 'i18n_list_locales',
  })
  @ApiQuery({
    name: 'includeInactive',
    required: false,
    description: '[Admin] `true`: gồm cả ngôn ngữ đang ẩn.',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.locales } })
  async list(
    @Req() request: Request,
    @Query('includeInactive') includeInactive?: string,
  ) {
    if (includeInactive !== 'true') return this.localeService.list();

    // As in GET /category: the route is public, only this variant is not.
    const user = await this.sessionAuth.resolveAuthenticatedUser(
      request.headers,
    );
    if (!user) {
      throw new UnauthorizedException('Bạn cần đăng nhập để tiếp tục');
    }
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Bạn không có quyền truy cập');
    }
    return this.localeService.list(true);
  }

  @Post('locales')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo locale mới',
    operationId: 'i18n_locale_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.i18n.locale } })
  create(@Body() dto: CreateLocaleDto) {
    return this.localeService.create(dto);
  }

  @Put('locales/:id')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cập nhật locale',
    description: 'Không ẩn, đổi mã hay đổi ngôn ngữ mặc định được.',
    operationId: 'i18n_locale_update',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.locale } })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLocaleDto) {
    return this.localeService.update(id, dto);
  }

  @Delete('locales/:id')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa locale',
    description: 'Trả 409 khi ngôn ngữ còn bản dịch: hãy ẩn nó thay vì xóa.',
    operationId: 'i18n_locale_remove',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.localeService.remove(id);
  }

  @Get('locale-config/messages')
  @ApiOperation({
    summary: 'Lấy JSON messages theo source + locale',
    operationId: 'i18n_locale_config_messages',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.messages } })
  messages(@Query() query: LocaleConfigQueryDto) {
    return this.localeService.messages(query);
  }

  @Get('locale-configs')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Danh sách cấu hình JSON theo locale/source (admin)',
    operationId: 'i18n_locale_config_list',
  })
  @ApiOkResponse({ schema: { example: [ResEx.i18n.config] } })
  listConfigs(@Query() query: LocaleConfigQueryDto) {
    return this.localeService.listConfigs(query);
  }

  @Post('locale-configs')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Tạo cấu hình JSON mới (admin)',
    operationId: 'i18n_locale_config_create',
  })
  @ApiCreatedResponse({ schema: { example: ResEx.i18n.config } })
  createConfig(@Body() dto: CreateLocaleConfigDto) {
    return this.localeService.createConfig(dto);
  }

  @Get('locale-configs/:id')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Chi tiết cấu hình JSON (admin)',
    operationId: 'i18n_locale_config_get',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.config } })
  getConfig(@Param('id', ParseUUIDPipe) id: string) {
    return this.localeService.getConfig(id);
  }

  @Put('locale-configs/:id')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cập nhật cấu hình JSON (admin)',
    description: '`configJson` được thay toàn bộ, không gộp với bản cũ.',
    operationId: 'i18n_locale_config_update',
  })
  @ApiOkResponse({ schema: { example: ResEx.i18n.config } })
  updateConfig(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocaleConfigDto,
  ) {
    return this.localeService.updateConfig(id, dto);
  }

  @Delete('locale-configs/:id')
  @RequireRoles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Xóa cấu hình JSON (admin)',
    operationId: 'i18n_locale_config_remove',
  })
  @ApiOkResponse({ schema: { example: { success: true } } })
  removeConfig(@Param('id', ParseUUIDPipe) id: string) {
    return this.localeService.removeConfig(id);
  }
}
