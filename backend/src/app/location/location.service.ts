import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import { Repository } from 'typeorm';
import { Province } from './entities/province.entity';
import { Ward } from './entities/ward.entity';

export interface ResolvedLocation {
  province: Province;
  ward: Ward;
}

const byVietnameseName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'vi');

@Injectable()
export class LocationService {
  constructor(
    @InjectRepository(Province)
    private readonly provinceRepository: Repository<Province>,
    @InjectRepository(Ward)
    private readonly wardRepository: Repository<Ward>,
  ) {}

  async listProvinces(): Promise<Array<{ code: string; name: string }>> {
    const provinces = await this.provinceRepository.find();
    return provinces
      .map(({ code, name }) => ({ code, name }))
      .sort(byVietnameseName);
  }

  async listWards(
    provinceCode: string,
  ): Promise<Array<{ code: string; name: string; postalCode: string | null }>> {
    const exists = await this.provinceRepository.exists({
      where: { code: provinceCode },
    });
    if (!exists) apiNotFound('Không tìm thấy tỉnh/thành phố');
    const wards = await this.wardRepository.find({ where: { provinceCode } });
    return wards
      .map(({ code, name, postalCode }) => ({ code, name, postalCode }))
      .sort(byVietnameseName);
  }

  /**
   * Checks a ward code (and, when given, that it lies in `provinceCode`) and
   * returns both units, for storing their names next to the codes.
   */
  async resolve(
    wardCode: string,
    provinceCode?: string,
  ): Promise<ResolvedLocation> {
    const ward = await this.wardRepository.findOne({
      where: { code: wardCode },
      relations: { province: true },
    });
    if (!ward) apiBadRequest('Phường/xã không hợp lệ');
    if (provinceCode && ward.provinceCode !== provinceCode) {
      apiBadRequest('Phường/xã không thuộc tỉnh/thành phố đã chọn');
    }
    return { province: ward.province, ward };
  }
}
