import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { Column, Entity, Index } from 'typeorm';

/** A language the store can be shown in. */
@Entity()
@Index('uq_locale_default', ['isDefault'], {
  unique: true,
  where: '"is_default" = true',
})
export class Locale extends BaseUuidEntity {
  @Column({ type: 'varchar', length: 10, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  nativeName: string | null;

  /** The language the catalog itself is written in (see DEFAULT_LOCALE). */
  @Column({ type: 'boolean', default: false })
  isDefault: boolean;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @Column({ type: 'int', default: 0 })
  displayOrder: number;
}
