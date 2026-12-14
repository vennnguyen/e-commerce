import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'src/app/user/entities/user.entity';
import { apiBadRequest, apiNotFound } from 'src/shared/helpers/api-i18n';
import { Repository } from 'typeorm';
import { UpdateProfileDto } from './dto/update-profile.dto';

export interface ProfileView {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  gender: string | null;
  birthday: string | null;
  role: string;
  emailVerified: boolean;
  createdAt: Date;
}

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async get(userId: string): Promise<ProfileView> {
    return this.toView(await this.findUser(userId));
  }

  async update(userId: string, dto: UpdateProfileDto): Promise<ProfileView> {
    if (dto.birthday) this.assertBirthday(dto.birthday);

    const changes: Partial<User> = {};
    if (dto.name !== undefined) changes.name = dto.name;
    if (dto.phone !== undefined) changes.phone = dto.phone;
    if (dto.gender !== undefined) changes.gender = dto.gender;
    if (dto.birthday !== undefined) changes.birthday = dto.birthday;

    if (Object.keys(changes).length) {
      await this.userRepository.update({ id: userId }, changes);
    }
    return this.get(userId);
  }

  private assertBirthday(birthday: string) {
    const today = new Date().toISOString().slice(0, 10);
    if (birthday > today) apiBadRequest('Ngày sinh không được ở tương lai');
    if (birthday < '1900-01-01') apiBadRequest('Ngày sinh không hợp lệ');
  }

  private async findUser(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) apiNotFound('Không tìm thấy người dùng');
    return user;
  }

  private toView(user: User): ProfileView {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      image: user.image,
      gender: user.gender,
      birthday: user.birthday,
      role: user.role,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
    };
  }
}
