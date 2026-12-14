import { Module } from '@nestjs/common';
import { ProductImageService } from './product-image.service';
import { ProductImageController } from './product-image.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductImage } from './entities/product-image.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { StorageModule } from 'src/app/storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProductImage, Product, ProductVariant]),
    StorageModule,
  ],
  controllers: [ProductImageController],
  providers: [ProductImageService],
  exports: [ProductImageService],
})
export class ProductImageModule {}
