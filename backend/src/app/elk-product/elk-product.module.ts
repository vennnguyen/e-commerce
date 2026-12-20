import { Module } from '@nestjs/common';
import { ProductModule } from '../product/product.module';
import { ElasticsearchClient } from './elasticsearch.client';
import { ElkProductController } from './elk-product.controller';
import { ElkProductService } from './elk-product.service';
import { ProductIndexerService } from './product-indexer.service';

@Module({
  imports: [ProductModule],
  controllers: [ElkProductController],
  providers: [ElasticsearchClient, ProductIndexerService, ElkProductService],
})
export class ElkProductModule {}
