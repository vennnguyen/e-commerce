import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocaleConfig } from './entities/locale-config.entity';
import { Locale } from './entities/locale.entity';
import {
  CategoryTranslation,
  ProductAttributeTranslation,
  ProductOptionTranslation,
  ProductOptionValueTranslation,
  ProductTranslation,
} from './entities/translation.entity';
import { LocaleController } from './locale.controller';
import { LocaleService } from './locale.service';
import { TranslationController } from './translation.controller';
import { TranslationService } from './translation.service';

/**
 * The category and product modules use this one to translate their responses,
 * so it must not import them: it reads their tables through the DataSource.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Locale,
      LocaleConfig,
      CategoryTranslation,
      ProductTranslation,
      ProductOptionTranslation,
      ProductOptionValueTranslation,
      ProductAttributeTranslation,
    ]),
  ],
  controllers: [LocaleController, TranslationController],
  providers: [LocaleService, TranslationService],
  exports: [LocaleService, TranslationService],
})
export class I18nModule {}
