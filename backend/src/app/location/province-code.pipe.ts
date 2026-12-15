import { BadRequestException, PipeTransform } from '@nestjs/common';

export const PROVINCE_CODE_PATTERN = /^\d{2}$/;
export const WARD_CODE_PATTERN = /^\d{5}$/;

export class ProvinceCodePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!PROVINCE_CODE_PATTERN.test(value)) {
      throw new BadRequestException('Mã tỉnh/thành phố phải gồm 2 chữ số');
    }
    return value;
  }
}
