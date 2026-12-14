import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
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
  ward: string;
  district: string;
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
          ...dto,
          addressLine2: dto.addressLine2 ?? null,
          postalCode: dto.postalCode ?? null,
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

      const { isDefault, ...fields } = dto;
      Object.assign(address, fields, {
        isDefault: isDefault ?? address.isDefault,
      });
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

  private toView(address: Address): AddressView {
    return {
      id: address.id,
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2,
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
