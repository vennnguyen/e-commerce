/**
 * English names for the categories and for product options and their values
 * (colours, versions), looked up by their Vietnamese text.
 *
 *   pnpm seed:translations
 *
 * Only adds what has no translation yet, so it can run again after new
 * products are loaded and never replaces what an admin wrote.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from 'src/app.module';
import { Category } from 'src/app/category/entities/category.entity';
import {
  CategoryTranslation,
  ProductOptionTranslation,
  ProductOptionValueTranslation,
} from 'src/app/i18n/entities/translation.entity';
import { LocaleService } from 'src/app/i18n/locale.service';
import {
  type TranslationKind,
  TranslationService,
} from 'src/app/i18n/translation.service';
import { ProductOptionValue } from 'src/app/product/entities/product-option-value.entity';
import { ProductOption } from 'src/app/product/entities/product-option.entity';
import { AdvancedConsoleLogger, DataSource, Logger } from 'typeorm';

const LOCALE = 'en';

const CATEGORIES: Record<string, string> = {
  'Điện thoại': 'Phones',
  'Máy tính bảng': 'Tablets',
  'Đồng hồ thông minh': 'Smartwatches',
  'Tai nghe': 'Headphones',
  'Phụ kiện': 'Accessories',
  Chuột: 'Mice',
  'Bàn phím': 'Keyboards',
  'Sạc dự phòng': 'Power banks',
  'Sạc & cáp': 'Chargers & cables',
  samsung: 'Samsung',
};

const DESCRIPTIONS: Record<string, string> = {
  'Các sản phẩm điện thoại': 'Mobile phones',
};

const OPTIONS: Record<string, string> = {
  'Màu sắc': 'Color',
  'Phiên bản': 'Version',
  'Dung lượng': 'Storage',
  'Bộ nhớ': 'Memory',
  'Kích thước': 'Size',
};

const VALUES: Record<string, string> = {
  // Colours
  Trắng: 'White',
  'Trắng Mây': 'Cloud White',
  'Trắng Starlight': 'Starlight White',
  'Trắng Ánh Sao': 'Starlight White',
  'Trắng - Vàng': 'White - Gold',
  'Trắng - Xanh': 'White - Blue',
  'Ánh sao': 'Starlight',
  Đen: 'Black',
  'Đen - Xám': 'Black - Gray',
  'Đen Không Gian': 'Space Black',
  'Trời Đêm': 'Midnight',
  'Đêm xanh thẳm': 'Midnight Blue',
  Bạc: 'Silver',
  Xám: 'Gray',
  'Xám nhạt': 'Light Gray',
  'Xám than': 'Charcoal Gray',
  'Xám không gian': 'Space Gray',
  Titan: 'Titanium',
  'Tự nhiên': 'Natural',
  Vàng: 'Gold',
  'Vàng nhạt': 'Light Gold',
  'Vàng Hồng': 'Rose Gold',
  'Đồng đậm': 'Dark Bronze',
  'Màu be': 'Beige',
  Nâu: 'Brown',
  Cam: 'Orange',
  'Cam Vũ Trụ': 'Cosmic Orange',
  Đỏ: 'Red',
  'Đỏ đô': 'Dark Red',
  'Đỏ Burgundy': 'Burgundy',
  Hồng: 'Pink',
  'Hồng nhạt': 'Light Pink',
  'Hồng phấn': 'Blush Pink',
  'Hồng ruốc': 'Hot Pink',
  'Hồng - Tím': 'Pink - Purple',
  Tím: 'Purple',
  'Tím nhạt': 'Light Purple',
  'Tím Oải Hương': 'Lavender',
  Xanh: 'Blue',
  'Xanh nhạt': 'Light Blue',
  'Xanh Đậm': 'Dark Blue',
  'Xanh đen': 'Blue Black',
  'Xanh tím': 'Violet Blue',
  'Xanh Dương': 'Blue',
  'Xanh dương nhạt': 'Light Blue',
  'Xanh dương đậm': 'Dark Blue',
  'Xanh da trời': 'Sky Blue',
  'Xanh da trời nhạt': 'Light Sky Blue',
  'Xanh Lam Nhạt': 'Light Blue',
  'Xanh Lam Khói': 'Mist Blue',
  'Xanh Lưu Ly': 'Lapis Blue',
  'Xanh Navy': 'Navy',
  'Xanh mòng két': 'Teal',
  'Xanh mint': 'Mint',
  'Xanh lá': 'Green',
  'Xanh lá nhạt': 'Light Green',
  'Xanh lá đậm': 'Dark Green',
  'Xanh Lá Xô Thơm': 'Sage Green',
  'Băng Thanh': 'Ice Blue',
  // Versions
  '16GB/512GB Sạc 70W': '16GB/512GB, 70W charger',
  'Dây Alpine': 'Alpine band',
  'Dây Ocean': 'Ocean band',
  'Dây TPU': 'TPU band',
  'Dây Trail': 'Trail band',
  'Dây cao su': 'Rubber band',
  'Viền gốm': 'Ceramic case',
  'Viền nhôm': 'Aluminum case',
};

/** Looks a text up regardless of letter case: "Xanh dương" = "Xanh Dương". */
function lookup(words: Record<string, string>) {
  const byText = new Map(
    Object.entries(words).map(([vi, en]) => [vi.toLowerCase(), en]),
  );
  return (text: string) => byText.get(text.trim().toLowerCase());
}

/** "128 GB" or "5G" reads the same in English; "Đen" does not. */
const needsTranslation = (text: string) => /[^\x20-\x7e]/.test(text);

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  const dataSource = app.get(DataSource);
  // The dev config logs every query; keep the output readable.
  (dataSource as { logger: Logger }).logger = new AdvancedConsoleLogger([
    'error',
    'warn',
  ]);
  const translations = app.get(TranslationService);
  const { manager } = dataSource;

  try {
    const locale = await app.get(LocaleService).getForContent(LOCALE);
    const where = { localeId: locale.id };

    const run = async (
      kind: TranslationKind,
      rows: Array<{ id: string; text: string; extra?: object }>,
      done: string[],
      find: (text: string) => string | undefined,
      field: 'name' | 'label',
    ) => {
      const translated = new Set(done);
      const unknown = new Set<string>();
      let added = 0;
      for (const { id, text, extra } of rows) {
        if (translated.has(id)) continue;
        const english = find(text);
        if (!english) {
          if (needsTranslation(text)) unknown.add(text);
          continue;
        }
        await translations.upsert(kind, id, LOCALE, {
          ...extra,
          [field]: english,
        });
        added++;
      }
      console.log(`${kind}: ${added} added, ${translated.size} already there`);
      if (unknown.size) {
        console.log(`  not in the word list: ${[...unknown].join(', ')}`);
      }
    };

    const describe = lookup(DESCRIPTIONS);
    await run(
      'category',
      (
        await manager.find(Category)
      ).map((row) => ({
        id: row.id,
        text: row.name,
        extra: { description: describe(row.description ?? '') ?? null },
      })),
      (
        await manager.findBy(CategoryTranslation, where)
      ).map((row) => row.categoryId),
      lookup(CATEGORIES),
      'name',
    );
    await run(
      'option',
      (
        await manager.find(ProductOption)
      ).map((row) => ({
        id: row.id,
        text: row.name,
      })),
      (
        await manager.findBy(ProductOptionTranslation, where)
      ).map((row) => row.optionId),
      lookup(OPTIONS),
      'name',
    );
    await run(
      'optionValue',
      (
        await manager.find(ProductOptionValue)
      ).map((row) => ({
        id: row.id,
        text: row.label,
      })),
      (
        await manager.findBy(ProductOptionValueTranslation, where)
      ).map((row) => row.optionValueId),
      lookup(VALUES),
      'label',
    );
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
