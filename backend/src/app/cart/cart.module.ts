import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductImage } from 'src/app/product-image/entities/product-image.entity';
import { StorageModule } from 'src/app/storage/storage.module';
import { CouponModule } from 'src/app/coupon/coupon.module';
import { ShippingModule } from 'src/app/shipping/shipping.module';
import { InternalSecretGuard } from 'src/core/guards/internal-secret.guard';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';
import { InternalCartController } from './internal-cart.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Cart,
      CartItem,
      Product,
      ProductVariant,
      ProductImage,
    ]),
    StorageModule,
    CouponModule,
    ShippingModule,
  ],
  controllers: [CartController, InternalCartController],
  providers: [CartService, InternalSecretGuard],
  exports: [CartService],
})
export class CartModule {}
