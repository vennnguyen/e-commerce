import { Category } from 'src/app/category/entities/category.entity';
import { Locale } from 'src/app/i18n/entities/locale.entity';
import { ProductAttribute } from 'src/app/product/entities/product-attribute.entity';
import { ProductOptionValue } from 'src/app/product/entities/product-option-value.entity';
import { ProductOption } from 'src/app/product/entities/product-option.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { BaseUuidEntity } from 'src/config/database/base-uuid.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

/**
 * One row per translated thing and language. They go away with the thing they
 * translate; a language that still has translations cannot be deleted.
 */
abstract class TranslationEntity extends BaseUuidEntity {
  @Index()
  @Column({ type: 'uuid' })
  localeId: string;

  @ManyToOne(() => Locale, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'locale_id' })
  locale: Locale;
}

@Entity()
@Index('uq_category_translation', ['categoryId', 'localeId'], { unique: true })
export class CategoryTranslation extends TranslationEntity {
  @Column({ type: 'uuid' })
  categoryId: string;

  @ManyToOne(() => Category, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;
}

@Entity()
@Index('uq_product_translation', ['productId', 'localeId'], { unique: true })
export class ProductTranslation extends TranslationEntity {
  @Column({ type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  shortDescription: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;
}

@Entity()
@Index('uq_product_option_translation', ['optionId', 'localeId'], {
  unique: true,
})
export class ProductOptionTranslation extends TranslationEntity {
  @Column({ type: 'uuid' })
  optionId: string;

  @ManyToOne(() => ProductOption, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'option_id' })
  option: ProductOption;

  @Column({ type: 'varchar', length: 255 })
  name: string;
}

@Entity()
@Index('uq_product_option_value_translation', ['optionValueId', 'localeId'], {
  unique: true,
})
export class ProductOptionValueTranslation extends TranslationEntity {
  @Column({ type: 'uuid' })
  optionValueId: string;

  @ManyToOne(() => ProductOptionValue, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'option_value_id' })
  optionValue: ProductOptionValue;

  @Column({ type: 'varchar', length: 255 })
  label: string;
}

@Entity()
@Index('uq_product_attribute_translation', ['attributeId', 'localeId'], {
  unique: true,
})
export class ProductAttributeTranslation extends TranslationEntity {
  @Column({ type: 'uuid' })
  attributeId: string;

  @ManyToOne(() => ProductAttribute, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attribute_id' })
  attribute: ProductAttribute;

  @Column({ name: 'attr_key', type: 'varchar', length: 255 })
  key: string;

  @Column({ name: 'attr_value', type: 'text' })
  value: string;

  @Column({ name: 'attr_group', type: 'varchar', length: 255, nullable: true })
  group: string | null;
}
