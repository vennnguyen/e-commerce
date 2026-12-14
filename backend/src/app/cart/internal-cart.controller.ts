import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { InternalSecretGuard } from 'src/core/guards/internal-secret.guard';
import { ResEx } from 'src/swagger/response-examples';
import { MergeCartDto } from './dto/cart-item.dto';
import { CartService } from './cart.service';

/** Called by the Next.js app (better-auth `onLinkAccount`), never by browsers. */
@ApiTags('Internal')
@ApiHeader({ name: 'x-internal-secret', required: true })
@UseGuards(InternalSecretGuard)
@Controller('internal/cart')
export class InternalCartController {
  constructor(private readonly cartService: CartService) {}

  @Post('merge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Merge cart từ anonymous user sang user đã đăng ký (server-to-server)',
    operationId: 'internal_cart_merge',
  })
  @ApiOkResponse({ schema: { example: ResEx.cart.merge } })
  merge(@Body() dto: MergeCartDto) {
    return this.cartService.mergeAnonymousCart(dto);
  }
}
