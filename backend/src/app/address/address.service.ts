import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  LocationService,
  type ResolvedLocation,
} from 'src/app/location/location.service';
import { User } from 'src/app/user/entities/user.entity';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { Address } from './entities/address.entity';

export const MAX_ADDRESSES_PER_USER = 10;

export interface AddressView {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  provinceCode: string | null;
  wardCode: string | null;
  ward: string;
  /** Only on addresses saved before 07/2025 codes; new ones have null. */
  district: string | null;
  city: string;
  postalCode: string | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A user's address book. Writes for one user run in a transaction that locks
 * the user row, so the default flag and the address limit cannot race.
 */
@Injectable()
export class AddressService {
  constructor(
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
    private readonly dataSource: DataSource,
    private readonly locationService: LocationService,
  ) {}

  /** Default address first, then newest. */
  async list(userId: string): Promise<AddressView[]> {
    const addresses = await this.addressRepository.find({
      where: { userId },
      order: { isDefault: 'DESC', createdAt: 'DESC', id: 'DESC' },
    });
    return addresses.map((address) => this.toView(address));
  }

  async findOne(userId: string, id: string): Promise<AddressView> {
    return this.toView(
      await this.findOwned(this.dataSource.manager, userId, id),
    );
  }

  async create(userId: string, dto: CreateAddressDto): Promise<AddressView> {
    const location = await this.locationService.resolve(
      dto.wardCode,
      dto.provinceCode,
    );
    const saved = await this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const count = await manager.count(Address, { where: { userId } });
      if (count >= MAX_ADDRESSES_PER_USER) {
        apiBadRequest(
          `Tối đa ${MAX_ADDRESSES_PER_USER} địa chỉ cho mỗi tài khoản`,
        );
      }

      // The first address is always the default.
      const isDefault = count === 0 || dto.isDefault === true;
      if (isDefault) await this.clearDefault(manager, userId);

      return manager.save(
        manager.create(Address, {
          fullName: dto.fullName,
          phone: dto.phone,
          addressLine1: dto.addressLine1,
          addressLine2: dto.addressLine2 ?? null,
          ...this.locationFields(location),
          postalCode: dto.postalCode ?? location.ward.postalCode,
          userId,
          isDefault,
        }),
      );
    });
    return this.toView(saved);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateAddressDto,
  ): Promise<AddressView> {
    const { isDefault, provinceCode, wardCode, ...fields } = dto;
    if (provinceCode && !wardCode) {
      apiBadRequest('Hãy chọn lại phường/xã khi đổi tỉnh/thành phố');
    }
    // The ward decides the province; a given provinceCode must match it.
    const location = wardCode
      ? await this.locationService.resolve(wardCode, provinceCode)
      : null;

    const saved = await this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const address = await this.findOwned(manager, userId, id);

      if (dto.isDefault === false && address.isDefault) {
        apiBadRequest(
          'Không thể bỏ địa chỉ mặc định; hãy đặt một địa chỉ khác làm mặc định',
        );
      }
      if (dto.isDefault === true && !address.isDefault) {
        await this.clearDefault(manager, userId);
      }

      Object.assign(address, fields, {
        isDefault: isDefault ?? address.isDefault,
      });
      if (location) {
        Object.assign(address, this.locationFields(location));
        if (fields.postalCode === undefined) {
          address.postalCode = location.ward.postalCode;
        }
      }
      return manager.save(address);
    });
    return this.toView(saved);
  }

  /** Soft delete; removing the default promotes the newest remaining one. */
  async remove(userId: string, id: string): Promise<{ success: true }> {
    await this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const address = await this.findOwned(manager, userId, id);
      await manager.softDelete(Address, { id: address.id });

      if (address.isDefault) {
        const next = await manager.findOne(Address, {
          where: { userId, id: Not(address.id) },
          order: { createdAt: 'DESC', id: 'DESC' },
        });
        if (next)
          await manager.update(Address, { id: next.id }, { isDefault: true });
      }
    });
    return { success: true };
  }

  private async findOwned(manager: EntityManager, userId: string, id: string) {
    const address = await manager.findOne(Address, { where: { id, userId } });
    if (!address) apiNotFound('Không tìm thấy địa chỉ');
    return address;
  }

  private async lockUser(manager: EntityManager, userId: string) {
    await manager
      .createQueryBuilder(User, 'user')
      .setLock('pessimistic_write')
      .where('user.id = :userId', { userId })
      .getOne();
  }

  private async clearDefault(manager: EntityManager, userId: string) {
    await manager.update(
      Address,
      { userId, isDefault: true },
      { isDefault: false },
    );
  }

  private locationFields({ province, ward }: ResolvedLocation) {
    return {
      provinceCode: province.code,
      wardCode: ward.code,
      city: province.name,
      ward: ward.name,
      district: null,
    };
  }

  private toView(address: Address): AddressView {
    return {
      id: address.id,
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
      provinceCode: address.provinceCode,
      wardCode: address.wardCode,
      ward: address.ward,
      district: address.district,
      city: address.city,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
      createdAt: address.createdAt,
      updatedAt: address.updatedAt,
    };
  }
}
