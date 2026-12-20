import { Injectable } from '@nestjs/common';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { Category } from 'src/app/category/entities/category.entity';
import { ProductAttribute } from 'src/app/product/entities/product-attribute.entity';
import { ProductOptionValue } from 'src/app/product/entities/product-option-value.entity';
import { ProductOption } from 'src/app/product/entities/product-option.entity';
import { Product } from 'src/app/product/entities/product.entity';
import {
  apiBadRequest,
  apiConflict,
  apiNotFound,
} from 'src/shared/helpers/api-i18n';
import {
  DataSource,
  EntityManager,
  EntityTarget,
  In,
  ObjectLiteral,
} from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import {
  ProductTranslationsBatchQueryDto,
  UpsertProductContentDto,
  UpsertProductTranslationsBulkDto,
} from './dto/translation.dto';
import { Locale } from './entities/locale.entity';
import {
  CategoryTranslation,
  ProductAttributeTranslation,
  ProductOptionTranslation,
  ProductOptionValueTranslation,
  ProductTranslation,
} from './entities/translation.entity';
import { ContentLocale, LocaleService } from './locale.service';

interface Kind {
  entity: EntityTarget<ObjectLiteral>;
  /** What is translated, and the column that points at it. */
  owner: EntityTarget<ObjectLiteral>;
  ownerKey: string;
  fields: string[];
  missing: string;
}

const KINDS = {
  category: {
    entity: CategoryTranslation,
    owner: Category,
    ownerKey: 'categoryId',
    fields: ['name', 'description'],
    missing: 'Không tìm thấy danh mục',
  },
  product: {
    entity: ProductTranslation,
    owner: Product,
    ownerKey: 'productId',
    fields: ['name', 'shortDescription', 'description'],
    missing: 'Không tìm thấy sản phẩm',
  },
  option: {
    entity: ProductOptionTranslation,
    owner: ProductOption,
    ownerKey: 'optionId',
    fields: ['name'],
    missing: 'Không tìm thấy tùy chọn sản phẩm',
  },
  optionValue: {
    entity: ProductOptionValueTranslation,
    owner: ProductOptionValue,
    ownerKey: 'optionValueId',
    fields: ['label'],
    missing: 'Không tìm thấy giá trị tùy chọn',
  },
  attribute: {
    entity: ProductAttributeTranslation,
    owner: ProductAttribute,
    ownerKey: 'attributeId',
    fields: ['key', 'value', 'group'],
    missing: 'Không tìm thấy thông số sản phẩm',
  },
} satisfies Record<string, Kind>;

export type TranslationKind = keyof typeof KINDS;
const kindOf = (kind: TranslationKind): Kind => KINDS[kind];

type Texts = Record<string, string | null | undefined>;
type Row = { id: string; locale?: Locale } & Record<string, unknown>;
type RowsByOwner = Map<string, Row>;

/** The parts of a product detail that can be translated. */
interface ProductDetailTexts {
  id: string;
  category: Category | null;
  options: ProductOption[];
  variants: Array<{
    optionValues: Array<{
      optionValueId: string;
      optionId: string;
      option: string;
      label: string;
    }>;
  }>;
  attributes: ProductAttribute[];
}

@Injectable()
export class TranslationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly locales: LocaleService,
    private readonly cache: CacheService,
  ) {}

  // --- one thing at a time, as in the spec ---

  async list(kind: TranslationKind, ownerId: string) {
    await this.assertOwner(kind, ownerId);
    const { entity, ownerKey } = kindOf(kind);
    const rows = await this.dataSource.getRepository(entity).find({
      where: { [ownerKey]: ownerId },
      relations: { locale: true },
      order: { locale: { displayOrder: 'ASC' } },
    });
    return (rows as Row[]).map(({ locale, ...row }) => ({
      ...row,
      locale: locale.code,
    }));
  }

  async get(kind: TranslationKind, ownerId: string, code: string) {
    const locale = await this.locales.getForContent(code);
    const row = (await this.load(kind, [ownerId], locale)).get(ownerId);
    if (!row) apiNotFound('Chưa có bản dịch cho ngôn ngữ này');
    return { ...row, locale: locale.code };
  }

  async upsert(
    kind: TranslationKind,
    ownerId: string,
    code: string,
    texts: object,
  ) {
    const locale = await this.locales.getForContent(code);
    await this.assertOwner(kind, ownerId);
    const { manager } = this.dataSource;
    await this.write(manager, kind, ownerId, locale.id, texts as Texts);
    await this.cache.invalidate(CATALOG_CACHE);
    return this.get(kind, ownerId, locale.code);
  }

  async remove(
    kind: TranslationKind,
    ownerId: string,
    code: string,
  ): Promise<{ success: true }> {
    const locale = await this.locales.getForContent(code);
    const { entity, ownerKey } = kindOf(kind);
    const { affected } = await this.dataSource
      .getRepository(entity)
      .delete({ [ownerKey]: ownerId, localeId: locale.id });
    if (!affected) apiNotFound('Chưa có bản dịch cho ngôn ngữ này');
    await this.cache.invalidate(CATALOG_CACHE);
    return { success: true };
  }

  /** All or nothing: an unknown language in the list saves none of them. */
  async upsertProductBulk(
    productId: string,
    { items }: UpsertProductTranslationsBulkDto,
  ) {
    await this.assertOwner('product', productId);
    const textsByLocale = new Map<string, Texts>();
    for (const { locale: code, ...texts } of items) {
      const locale = await this.locales.getForContent(code);
      if (textsByLocale.has(locale.id)) {
        apiBadRequest(`Ngôn ngữ "${locale.code}" bị lặp lại`);
      }
      textsByLocale.set(locale.id, texts);
    }
    await this.dataSource.transaction(async (manager) => {
      for (const [localeId, texts] of textsByLocale) {
        await this.write(manager, 'product', productId, localeId, texts);
      }
    });
    await this.cache.invalidate(CATALOG_CACHE);
    return this.list('product', productId);
  }

  /** Public, for lists that only hold product ids (e.g. the cart). */
  async productBatch({ ids, locale: code }: ProductTranslationsBatchQueryDto) {
    const locale = await this.locales.resolve(code);
    if (!locale) return [];
    const rows = await this.load('product', ids, locale);
    return [...rows.values()].map((row) => ({ ...row, locale: locale.code }));
  }

  // --- every text of one product, for the admin form ---

  /** Original texts next to their translations (null when there is none). */
  async getProductContent(productId: string, code: string) {
    const locale = await this.locales.getForContent(code);
    const product = await this.loadProduct(productId);
    const { options, values, attributes } = textOwners(product);
    const [productRows, optionRows, valueRows, attributeRows] =
      await Promise.all([
        this.load('product', [productId], locale),
        this.load('option', idsOf(options), locale),
        this.load('optionValue', idsOf(values), locale),
        this.load('attribute', idsOf(attributes), locale),
      ]);
    const pair = (
      kind: TranslationKind,
      source: { id: string },
      rows: RowsByOwner,
    ) => {
      const translated = rows.get(source.id);
      return {
        id: source.id,
        source: pickTexts(kind, source),
        translation: translated ? pickTexts(kind, translated) : null,
      };
    };
    return {
      locale: locale.code,
      product: pair('product', product, productRows),
      options: options.map((option) => ({
        ...pair('option', option, optionRows),
        values: (option.values ?? []).map((value) =>
          pair('optionValue', value, valueRows),
        ),
      })),
      attributes: attributes.map((attribute) =>
        pair('attribute', attribute, attributeRows),
      ),
    };
  }

  /**
   * Saves the whole form in one transaction. An entry with only blank texts
   * loses its translation; one that is partly blank keeps the original text
   * for the rest. Entries left out are not touched.
   */
  async saveProductContent(
    productId: string,
    code: string,
    dto: UpsertProductContentDto,
  ) {
    const locale = await this.locales.getForContent(code);
    const product = await this.loadProduct(productId);
    const { options, values, attributes } = textOwners(product);

    await this.dataSource.transaction(async (manager) => {
      const save = async (
        kind: TranslationKind,
        sources: Array<{ id: string }>,
        entries: Array<{ id: string }>,
      ) => {
        const byId = new Map(sources.map((source) => [source.id, source]));
        for (const { id, ...texts } of entries) {
          const source = byId.get(id);
          if (!source) {
            apiConflict(
              'Sản phẩm vừa được thay đổi, vui lòng tải lại trang rồi lưu lại',
            );
          }
          await this.writeOrClear(manager, kind, source, locale.id, texts);
        }
      };
      await save('product', [product], [{ ...dto.product, id: productId }]);
      await save('option', options, dto.options);
      await save('optionValue', values, dto.optionValues);
      await save('attribute', attributes, dto.attributes);
    });
    await this.cache.invalidate(CATALOG_CACHE);
    return this.getProductContent(productId, locale.code);
  }

  // --- catalog responses ---

  /** Names and descriptions, also of `children` when they were loaded. */
  async localizeCategories<T extends Category>(
    categories: T[],
    locale: ContentLocale,
  ): Promise<Array<T & { locale: string }>> {
    const children = categories.flatMap((category) => category.children ?? []);
    const rows = await this.load(
      'category',
      idsOf([...categories, ...children]),
      locale,
    );
    return categories.map((category) => ({
      ...overlay('category', category, rows),
      ...(category.children && {
        children: category.children.map((child) =>
          overlay('category', child, rows),
        ),
      }),
      locale: locale.code,
    }));
  }

  async localizeProductList<
    T extends { id: string; categoryId: string; categoryName: string },
  >(products: T[], locale: ContentLocale): Promise<T[]> {
    const categoryIds = products.map((product) => product.categoryId);
    const [rows, categories] = await Promise.all([
      this.load('product', idsOf(products), locale),
      this.load('category', [...new Set(categoryIds)], locale),
    ]);
    return products.map((product) => ({
      ...overlay('product', product, rows),
      categoryName: textOf(
        categories,
        product.categoryId,
        'name',
        product.categoryName,
      ),
    }));
  }

  async localizeProductDetail<T extends ProductDetailTexts>(
    product: T,
    locale: ContentLocale,
  ): Promise<T & { locale: string }> {
    const { options, values, attributes } = textOwners(product);
    const { category } = product;
    const [productRows, categoryRows, optionRows, valueRows, attributeRows] =
      await Promise.all([
        this.load('product', [product.id], locale),
        this.load('category', category ? [category.id] : [], locale),
        this.load('option', idsOf(options), locale),
        this.load('optionValue', idsOf(values), locale),
        this.load('attribute', idsOf(attributes), locale),
      ]);
    return {
      ...overlay('product', product, productRows),
      category: category && overlay('category', category, categoryRows),
      options: options.map((option) => ({
        ...overlay('option', option, optionRows),
        values: (option.values ?? []).map((value) =>
          overlay('optionValue', value, valueRows),
        ),
      })),
      variants: product.variants.map((variant) => ({
        ...variant,
        optionValues: variant.optionValues.map((selection) => ({
          ...selection,
          option: textOf(
            optionRows,
            selection.optionId,
            'name',
            selection.option,
          ),
          label: textOf(
            valueRows,
            selection.optionValueId,
            'label',
            selection.label,
          ),
        })),
      })),
      attributes: attributes.map((attribute) =>
        overlay('attribute', attribute, attributeRows),
      ),
      locale: locale.code,
    };
  }

  // --- helpers ---

  private async assertOwner(kind: TranslationKind, id: string) {
    const { owner, missing } = kindOf(kind);
    const exists = await this.dataSource
      .getRepository(owner)
      .exists({ where: { id } });
    if (!exists) apiNotFound(missing);
  }

  private async loadProduct(id: string): Promise<Product> {
    const product = await this.dataSource.getRepository(Product).findOne({
      where: { id },
      relations: { options: { values: true }, attributes: true },
      order: {
        options: { displayOrder: 'ASC', values: { displayOrder: 'ASC' } },
        attributes: { displayOrder: 'ASC' },
      },
    });
    if (!product) apiNotFound(KINDS.product.missing);
    return product;
  }

  /** Translations into one language, by the id of what they translate. */
  private async load(
    kind: TranslationKind,
    ownerIds: string[],
    locale: ContentLocale,
  ): Promise<RowsByOwner> {
    if (ownerIds.length === 0) return new Map();
    const { entity, ownerKey } = kindOf(kind);
    const rows = (await this.dataSource.getRepository(entity).find({
      where: { [ownerKey]: In(ownerIds), localeId: locale.id },
    })) as Row[];
    return new Map(rows.map((row) => [row[ownerKey] as string, row]));
  }

  private async writeOrClear(
    manager: EntityManager,
    kind: TranslationKind,
    source: { id: string },
    localeId: string,
    entry: Texts,
  ) {
    const { entity, ownerKey, fields } = kindOf(kind);
    if (fields.every((field) => !entry[field])) {
      await manager.delete(entity, { [ownerKey]: source.id, localeId });
      return;
    }
    // Columns that may not be null repeat the original text.
    const { metadata } = manager.getRepository(entity);
    const originals = pickTexts(kind, source);
    const texts = Object.fromEntries(
      fields.map((field) => [
        field,
        entry[field] ||
          (metadata.findColumnWithPropertyName(field).isNullable
            ? null
            : originals[field]),
      ]),
    );
    await this.write(manager, kind, source.id, localeId, texts);
  }

  /** One statement, so two admins saving at once cannot collide. */
  private async write(
    manager: EntityManager,
    kind: TranslationKind,
    ownerId: string,
    localeId: string,
    texts: Texts,
  ) {
    const { entity, ownerKey, fields } = kindOf(kind);
    const { metadata } = manager.getRepository(entity);
    const columns = (properties: string[]) =>
      properties.map(
        (property) =>
          metadata.findColumnWithPropertyName(property).databaseName,
      );
    await manager
      .createQueryBuilder()
      .insert()
      .into(entity)
      .values({
        id: uuidv7(),
        [ownerKey]: ownerId,
        localeId,
        ...Object.fromEntries(
          fields.map((field) => [field, texts[field] ?? null]),
        ),
      })
      .orUpdate(
        columns([...fields, 'updatedAt']),
        columns([ownerKey, 'localeId']),
      )
      .execute();
  }
}

const idsOf = (rows: Array<{ id: string }>) => rows.map((row) => row.id);

function textOwners(product: {
  options?: ProductOption[];
  attributes?: ProductAttribute[];
}) {
  const options = product.options ?? [];
  return {
    options,
    values: options.flatMap((option) => option.values ?? []),
    attributes: product.attributes ?? [],
  };
}

function pickTexts(kind: TranslationKind, row: object): Record<string, string> {
  return Object.fromEntries(
    kindOf(kind).fields.map((field) => [field, (row as Row)[field] ?? null]),
  ) as Record<string, string>;
}

/** `row` with its translated texts; a text without a translation stays. */
function overlay<T extends { id: string }>(
  kind: TranslationKind,
  row: T,
  translations: RowsByOwner,
): T {
  const translated = translations.get(row.id);
  if (!translated) return row;
  const texts = Object.entries(pickTexts(kind, translated)).filter(
    ([, text]) => text,
  );
  return { ...row, ...Object.fromEntries(texts) };
}

function textOf(
  translations: RowsByOwner,
  id: string,
  field: string,
  original: string,
): string {
  return (translations.get(id)?.[field] as string | undefined) || original;
}
