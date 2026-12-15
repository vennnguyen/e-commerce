import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AddressModule } from 'src/app/address/address.module';
import { CouponModule } from 'src/app/coupon/coupon.module';
import { Payment } from 'src/app/payment/entities/payment.entity';
import { PayosModule } from 'src/app/payos/payos.module';
import { ShippingModule } from 'src/app/shipping/shipping.module';
import { StorageModule } from 'src/app/storage/storage.module';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';
import { OrderExpiryService } from './order-expiry.service';
import { OrderLinesService } from './order-lines.service';
import { CheckoutController, OrderController } from './order.controller';
import { OrderService } from './order.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem, Payment]),
    AddressModule,
    CouponModule,
    PayosModule,
    ShippingModule,
    StorageModule,
  ],
  controllers: [OrderController, CheckoutController],
  providers: [OrderService, OrderLinesService, OrderExpiryService],
  exports: [OrderService],
})
export class OrderModule {}
