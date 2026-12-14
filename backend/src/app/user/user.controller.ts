import {
  Controller,
  ForbiddenException,
  Get,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from 'src/core/decorators/current-user.decorator';
import { AuthGuard } from 'src/core/guards/auth.guard';
import { apiNotFound } from 'src/shared/helpers/api-i18n';
import { UserRole } from 'src/shared/types/enum';
import { ResEx } from 'src/swagger/response-examples';
import type { User } from './entities/user.entity';
import { UserService } from './user.service';

@ApiTags('Người dùng (User)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  /** Admins can look up anyone; everyone else only themselves. */
  @Get('get-user')
  @ApiOperation({
    summary: 'Lấy thông tin user theo query id (yêu cầu session)',
    operationId: 'user_get_by_id',
  })
  @ApiQuery({ name: 'id', required: true, format: 'uuid' })
  @ApiOkResponse({ schema: { example: ResEx.user.one } })
  async getUser(
    @CurrentUser() current: User,
    @Query('id', ParseUUIDPipe) id: string,
  ) {
    if (current.role !== UserRole.ADMIN && current.id !== id) {
      throw new ForbiddenException('Bạn chỉ xem được thông tin của chính mình');
    }
    const user = await this.userService.getUser(id);
    if (!user) apiNotFound('Không tìm thấy người dùng');
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      image: user.image,
    };
  }
}
