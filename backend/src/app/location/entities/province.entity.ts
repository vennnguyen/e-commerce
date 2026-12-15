import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { Ward } from './ward.entity';

/** Province-level unit after the 07/2025 reorganization (34 units). */
@Entity()
export class Province {
  /** Official two-digit code, e.g. "01" Hà Nội, "79" TP.HCM. */
  @PrimaryColumn({ type: 'varchar', length: 2 })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @OneToMany(() => Ward, (ward) => ward.province)
  wards: Ward[];
}
