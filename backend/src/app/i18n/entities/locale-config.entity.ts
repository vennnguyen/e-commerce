import { Locale } from 'src/app/i18n/entities/locale.entity';
import type { ConfigSource, Messages } from 'src/app/i18n/i18n.constants';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

/** UI texts of one app in one language, on top of the files it ships with. */
@Entity()
@Index('uq_locale_config_locale_source', ['localeId', 'source'], {
  unique: true,
})
export class LocaleConfig extends BaseUuidEntity {
  @Column({ type: 'uuid' })
  localeId: string;

  @ManyToOne(() => Locale, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'locale_id' })
  locale: Locale;

  @Column({ type: 'varchar', length: 50 })
  source: ConfigSource;

  @Column({ type: 'jsonb' })
  configJson: Messages;
}
