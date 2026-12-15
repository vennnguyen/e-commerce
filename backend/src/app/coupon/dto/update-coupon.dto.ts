import { PartialType } from '@nestjs/swagger';
import { CreateCouponDto } from './create-coupon.dto';

/** `null` clears description, maxDiscountAmount and the usage limits only. */
export class UpdateCouponDto extends PartialType(CreateCouponDto) {}
