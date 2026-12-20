import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation';
import { PinoLoggerModule } from './config/logger/logger.module';
import { AppThrottlerModule } from './config/throttler/throttler.module';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CorrelationIdMiddleware } from './core/middlewares/correlation-id.middleware';
import { AllExceptionsFilter } from './core/filters/all-exceptions.filter';

import { allConfig } from './config/configuration';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypeOrmConfigService } from './config/database/typeorm-config.service';
import { AuthModule } from './app/auth/auth.module';
import { CacheModule } from './app/cache/cache.module';
import { UserModule } from './app/user/user.module';
import { AddressModule } from './app/address/address.module';
import { CategoryModule } from './app/category/category.module';
import { ProductModule } from './app/product/product.module';
import { ElkProductModule } from './app/elk-product/elk-product.module';
import { ProductImageModule } from './app/product-image/product-image.module';
import { CartModule } from './app/cart/cart.module';
import { ProfileModule } from './app/profile/profile.module';
import { LocationModule } from './app/location/location.module';
import { CouponModule } from './app/coupon/coupon.module';
import { OrderModule } from './app/order/order.module';
import { PaymentModule } from './app/payment/payment.module';
import { DashboardModule } from './app/dashboard/dashboard.module';
import { ReviewModule } from './app/review/review.module';
import { FavoriteModule } from './app/favorite/favorite.module';
import { I18nModule } from './app/i18n/i18n.module';
import { EmailModule } from './app/email/email.module';
import { ScheduleModule } from '@nestjs/schedule';

const envFile =
  process.env.NODE_ENV === 'production'
    ? ['.env.prod', '.env']
    : ['.env.dev', '.env'];

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: envFile,
      isGlobal: true,
      cache: true,
      validate: validateEnv,
      load: allConfig,
    }),
    PinoLoggerModule,
    CacheModule,
    AppThrottlerModule,
    TypeOrmModule.forRootAsync({
      useClass: TypeOrmConfigService,
    }),
    AuthModule,
    UserModule,
    AddressModule,
    CategoryModule,
    ProductModule,
    ElkProductModule,
    ProductImageModule,
    CartModule,
    ProfileModule,
    LocationModule,
    CouponModule,
    OrderModule,
    PaymentModule,
    DashboardModule,
    ReviewModule,
    FavoriteModule,
    I18nModule,
    EmailModule,
    ScheduleModule.forRoot(),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Nest 11 / path-to-regexp v8 syntax: a bare '*' logs a deprecation warning.
    consumer.apply(CorrelationIdMiddleware).forRoutes('{*splat}');
  }
}
