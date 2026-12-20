import { Module } from '@nestjs/common';
import { ProductService } from './product.service';
import { ProductController } from './product.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import { Category } from '../category/entities/category.entity';
import { ProductSearchService } from './product-search.service';
import { ProductVariantService } from './product-variant.service';
import { ProductOption } from './entities/product-option.entity';
import { ProductOptionValue } from './entities/product-option-value.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { VariantOptionValue } from './entities/variant-option-value.entity';
import { ProductAttribute } from './entities/product-attribute.entity';
import { StorageModule } from '../storage/storage.module';
import { I18nModule } from '../i18n/i18n.module';

@Module({
  imports: [
    StorageModule,
    I18nModule,
    TypeOrmModule.forFeature([
      Product,
      Category,
      ProductOption,
      ProductOptionValue,
      ProductVariant,
      VariantOptionValue,
      ProductAttribute,
    ]),
  ],
  controllers: [ProductController],
  providers: [ProductService, ProductSearchService, ProductVariantService],
  exports: [ProductService, ProductSearchService],
})
export class ProductModule {}
