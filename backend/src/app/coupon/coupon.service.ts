import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  apiBadRequest,
  apiConflict,
  apiNotFound,
} from 'src/shared/helpers/api-i18n';
import { Brackets, EntityManager, QueryFailedError, Repository } from 'typeorm';
import { type CouponEvaluation, evaluateCoupon } from './coupon-rules';
import {
  CouponPageQueryDto,
  FeaturedCouponQueryDto,
  ValidateCouponDto,
} from './dto/coupon-query.dto';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { CouponUsage } from './entities/coupon-usage.entity';
import { Coupon, CouponDiscountType } from './entities/coupon.entity';

/** What customers see: no usage counters. */
export interface PublicCouponView {
  id: string;
  code: string;
  description: string | null;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  validFrom: Date;
  validUntil: Date;
}

export interface AdminCouponView extends PublicCouponView {
  usageLimit: number | null;
  usageLimitPerUser: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CouponValidationView extends CouponEvaluation {
  code: string;
  coupon: PublicCouponView | null;
}

const NOT_NULLABLE = [
  'code',
  'discountType',
  'discountValue',
  'minOrderAmount',
  'validFrom',
  'validUntil',
  'isActive',
] as const;

const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string } | undefined)?.code === '23505';

@Injectable()
export class CouponService {
  constructor(
    @InjectRepository(Coupon)
    private readonly couponRepository: Repository<Coupon>,
    @InjectRepository(CouponUsage)
    private readonly usageRepository: Repository<CouponUsage>,
  ) {}

  // --- admin ---

  async create(dto: CreateCouponDto): Promise<AdminCouponView> {
    this.rejectNulls(dto);
    const coupon = this.couponRepository.create({
      code: dto.code,
      description: dto.description ?? null,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      minOrderAmount: dto.minOrderAmount ?? 0,
      maxDiscountAmount: dto.maxDiscountAmount ?? null,
      usageLimit: dto.usageLimit ?? null,
      usageLimitPerUser: dto.usageLimitPerUser ?? null,
      validFrom: new Date(dto.validFrom),
      validUntil: new Date(dto.validUntil),
      isActive: dto.isActive ?? true,
    });
    this.assertConsistent(coupon);
    return this.toAdminView(await this.saveUnique(coupon));
  }

  async page(query: CouponPageQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const qb = this.couponRepository
      .createQueryBuilder('coupon')
      .orderBy('coupon.createdAt', 'DESC')
      .addOrderBy('coupon.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (query.search?.trim()) {
      const search = `%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere(
        new Brackets((where) =>
          where
            .where('coupon.code ILIKE :search', { search })
            .orWhere('coupon.description ILIKE :search', { search }),
        ),
      );
    }
    if (query.isActive !== undefined) {
      qb.andWhere('coupon.isActive = :isActive', {
        isActive: query.isActive,
      });
    }
    const [coupons, total] = await qb.getManyAndCount();
    return {
      data: coupons.map((coupon) => this.toAdminView(coupon)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<AdminCouponView> {
    return this.toAdminView(await this.findOrFail(id));
  }

  async update(id: string, dto: UpdateCouponDto): Promise<AdminCouponView> {
    this.rejectNulls(dto);
    const coupon = await this.findOrFail(id);
    const { validFrom, validUntil, ...fields } = dto;
    Object.assign(coupon, fields);
    if (validFrom !== undefined) coupon.validFrom = new Date(validFrom);
    if (validUntil !== undefined) coupon.validUntil = new Date(validUntil);
    this.assertConsistent(coupon);
    return this.toAdminView(await this.saveUnique(coupon));
  }

  /** Soft delete: orders keep their snapshot, carts drop the coupon on read. */
  async remove(id: string): Promise<{ success: true }> {
    const coupon = await this.findOrFail(id);
    await this.couponRepository.softDelete({ id: coupon.id });
    return { success: true };
  }

  // --- customers ---

  /** Active, currently valid coupons with redemptions left, newest first. */
  async featured(query: FeaturedCouponQueryDto): Promise<PublicCouponView[]> {
    const now = new Date();
    const coupons = await this.couponRepository
      .createQueryBuilder('coupon')
      .where('coupon.isActive = true')
      .andWhere('coupon.validFrom <= :now AND coupon.validUntil >= :now', {
        now,
      })
      .andWhere(
        '(coupon.usageLimit IS NULL OR coupon.usedCount < coupon.usageLimit)',
      )
      .orderBy('coupon.createdAt', 'DESC')
      .addOrderBy('coupon.id', 'DESC')
      .take(query.limit ?? 6)
      .getMany();
    return coupons.map((coupon) => this.toPublicView(coupon));
  }

  /** Previews a code; business failures are `valid: false`, not errors. */
  async validate(
    userId: string,
    dto: ValidateCouponDto,
  ): Promise<CouponValidationView> {
    const coupon = await this.findByCode(dto.code);
    const evaluation = await this.evaluate(
      coupon,
      userId,
      dto.subtotal ?? null,
    );
    return {
      ...evaluation,
      code: dto.code,
      coupon: coupon && evaluation.valid ? this.toPublicView(coupon) : null,
    };
  }

  // --- for cart and orders ---

  findByCode(code: string, manager?: EntityManager): Promise<Coupon | null> {
    const repository = manager?.getRepository(Coupon) ?? this.couponRepository;
    return repository.findOne({ where: { code: code.trim().toUpperCase() } });
  }

  /** Includes soft-deleted coupons, so a cart can report a deleted code. */
  findById(id: string, manager?: EntityManager): Promise<Coupon | null> {
    const repository = manager?.getRepository(Coupon) ?? this.couponRepository;
    return repository.findOne({ where: { id }, withDeleted: true });
  }

  async evaluate(
    coupon: Coupon | null,
    userId: string,
    subtotal: number | null,
    manager?: EntityManager,
  ): Promise<CouponEvaluation> {
    const userUsage =
      coupon && coupon.usageLimitPerUser !== null
        ? await (
            manager?.getRepository(CouponUsage) ?? this.usageRepository
          ).count({ where: { couponId: coupon.id, userId } })
        : 0;
    return evaluateCoupon(coupon, { subtotal, userUsage });
  }

  toPublicView(coupon: Coupon): PublicCouponView {
    return {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountAmount: coupon.maxDiscountAmount,
      validFrom: coupon.validFrom,
      validUntil: coupon.validUntil,
    };
  }

  // --- helpers ---

  private toAdminView(coupon: Coupon): AdminCouponView {
    return {
      ...this.toPublicView(coupon),
      usageLimit: coupon.usageLimit,
      usageLimitPerUser: coupon.usageLimitPerUser,
      usedCount: coupon.usedCount,
      isActive: coupon.isActive,
      createdAt: coupon.createdAt,
      updatedAt: coupon.updatedAt,
    };
  }

  private async findOrFail(id: string): Promise<Coupon> {
    const coupon = await this.couponRepository.findOne({ where: { id } });
    if (!coupon) apiNotFound('Không tìm thấy mã giảm giá');
    return coupon;
  }

  private async saveUnique(coupon: Coupon): Promise<Coupon> {
    // A live coupon with this code: check first for a clear message, and
    // rely on the partial unique index when two requests race.
    const clash = await this.couponRepository.findOne({
      where: { code: coupon.code },
      select: { id: true },
    });
    if (clash && clash.id !== coupon.id) {
      apiConflict(`Mã giảm giá ${coupon.code} đã tồn tại`);
    }
    try {
      return await this.couponRepository.save(coupon);
    } catch (error) {
      if (isUniqueViolation(error)) {
        apiConflict(`Mã giảm giá ${coupon.code} đã tồn tại`);
      }
      throw error;
    }
  }

  private rejectNulls(dto: UpdateCouponDto) {
    for (const key of NOT_NULLABLE) {
      if (dto[key] === null) apiBadRequest(`${key} không được để trống`);
    }
  }

  /** Rules that span several fields, checked on the merged coupon. */
  private assertConsistent(coupon: Coupon) {
    if (
      coupon.discountType === CouponDiscountType.PERCENTAGE &&
      coupon.discountValue > 100
    ) {
      apiBadRequest('Giảm theo phần trăm không được vượt quá 100%');
    }
    if (coupon.validUntil <= coupon.validFrom) {
      apiBadRequest('Ngày kết thúc phải sau ngày bắt đầu');
    }
  }
}
