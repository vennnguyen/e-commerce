import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AddressModule } from 'src/app/address/address.module';
import { User } from 'src/app/user/entities/user.entity';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

@Module({
  imports: [TypeOrmModule.forFeature([User]), AddressModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
