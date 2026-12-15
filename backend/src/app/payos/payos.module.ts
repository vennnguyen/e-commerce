import { Module } from '@nestjs/common';
import { PayosClient } from './payos.client';

@Module({
  providers: [PayosClient],
  exports: [PayosClient],
})
export class PayosModule {}
