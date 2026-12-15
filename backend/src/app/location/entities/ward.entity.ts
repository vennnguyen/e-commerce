import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Province } from './province.entity';

/** Ward / commune / special zone, directly under a province (no district level). */
@Entity()
export class Ward {
  /** Official five-digit code, e.g. "00004" Phường Ba Đình. */
  @PrimaryColumn({ type: 'varchar', length: 5 })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Index()
  @Column({ type: 'varchar', length: 2 })
  provinceCode: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  postalCode: string | null;

  @ManyToOne(() => Province, (province) => province.wards, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'province_code' })
  province: Province;
}
