import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocationModule } from 'src/app/location/location.module';
import { AddressService } from './address.service';
import { Address } from './entities/address.entity';

/** The address book; its routes live under /profile/addresses (ProfileModule). */
@Module({
  imports: [TypeOrmModule.forFeature([Address]), LocationModule],
  providers: [AddressService],
  exports: [AddressService],
})
export class AddressModule {}
