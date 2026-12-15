import { Province } from 'src/app/location/entities/province.entity';
import { Ward } from 'src/app/location/entities/ward.entity';
import { User } from 'src/app/user/entities/user.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import {
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from 'typeorm';

/** A saved shipping address. At most one live default per user. */
@Entity()
@Index('user_default_address', ['userId'], {
  unique: true,
  where: '"is_default" = true AND "deleted_at" IS NULL',
})
export class Address extends BaseUuidEntity {
  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 100 })
  fullName: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'varchar', length: 255 })
  addressLine1: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  addressLine2: string | null;

  /** Ward name, copied from `wardCode` (free text on addresses saved before codes). */
  @Column({ type: 'varchar', length: 100 })
  ward: string;

  /** Districts were abolished in 07/2025; only old free-text addresses have one. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  district: string | null;

  /** Province name, copied from `provinceCode`. */
  @Column({ type: 'varchar', length: 100 })
  city: string;

  /** Null on addresses saved before province/ward selection existed. */
  @Index()
  @Column({ type: 'varchar', length: 2, nullable: true })
  provinceCode: string | null;

  @Index()
  @Column({ type: 'varchar', length: 5, nullable: true })
  wardCode: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  postalCode: string | null;

  @Column({ default: false })
  isDefault: boolean;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Province, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'province_code' })
  province: Province | null;

  @ManyToOne(() => Ward, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'ward_code' })
  wardUnit: Ward | null;
}
