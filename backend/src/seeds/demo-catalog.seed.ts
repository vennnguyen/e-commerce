/**
 * Loads a demo catalog (categories, products, variants, specs, images) from a
 * JSON file through the real services, so every row passes the same
 * validation and invariants as the admin API.
 *
 *   pnpm seed:demo <data.json> <imagesDir>    load (skips SKUs that exist)
 *   pnpm seed:demo --purge                    hard-delete every DEMO- product
 *
 * Images are files named `<SKU>-<n>.jpg|png|webp|gif` in imagesDir; 1 is the
 * primary one. A product without files is created anyway, and a later run
 * attaches files to demo products that still have no image.
 *
 * Demo products are recognised by the `DEMO-` SKU prefix. Purge removes their
 * stored image files too and leaves categories in place; order lines that
 * reference a demo product keep their name/price snapshot.
 */
import 'reflect-metadata';
import fs from 'node:fs';
import path from 'node:path';
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AdvancedConsoleLogger, DataSource, Logger } from 'typeorm';
import { AppModule } from 'src/app.module';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { Category } from 'src/app/category/entities/category.entity';
import { CategoryService } from 'src/app/category/category.service';
import { CreateProductDto } from 'src/app/product/dto/create-product.dto';
import { ProductService } from 'src/app/product/product.service';
import { ProductImageService } from 'src/app/product-image/product-image.service';
import { StorageService } from 'src/app/storage/storage.service';

const PREFIX = 'DEMO-';

interface SeedCategory {
  key: string;
  name: string;
  slug: string;
  parentKey?: string;
  description?: string;
  displayOrder?: number;
}
type SeedProduct = Omit<CreateProductDto, 'categoryId'> & { category: string };
interface SeedData {
  categories: SeedCategory[];
  products: SeedProduct[];
}

async function main() {
  const args = process.argv.slice(2);
  const purge = args.includes('--purge');
  const [dataFile, imagesDir] = args.filter((a) => !a.startsWith('--'));
  if (!purge && (!dataFile || !imagesDir)) {
    console.error('Usage: pnpm seed:demo <data.json> <imagesDir> | --purge');
    process.exit(2);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  // The dev config logs every query; keep the seed output readable.
  (app.get(DataSource) as { logger: Logger }).logger =
    new AdvancedConsoleLogger(['error', 'warn']);
  try {
    if (purge) {
      await purgeDemo(app.get(DataSource), app.get(StorageService));
      // Purge writes SQL directly; the services below invalidate by themselves.
      await app.get(CacheService).invalidate(CATALOG_CACHE);
    } else
      await load(
        app.get(DataSource),
        app.get(CategoryService),
        app.get(ProductService),
        app.get(ProductImageService),
        JSON.parse(fs.readFileSync(dataFile, 'utf8')) as SeedData,
        imagesDir,
      );
  } finally {
    await app.close();
  }
}

async function load(
  dataSource: DataSource,
  categories: CategoryService,
  products: ProductService,
  images: ProductImageService,
  data: SeedData,
  imagesDir: string,
) {
  // Categories: reuse a live one with the same slug, create the rest (parents first).
  const categoryRepo = dataSource.getRepository(Category);
  const ids = new Map<string, string>();
  for (const c of data.categories) {
    const existing = await categoryRepo.findOne({
      where: { slug: c.slug },
      withDeleted: true,
    });
    if (existing?.deletedAt) {
      throw new Error(
        `Category slug "${c.slug}" belongs to a deleted category; rename one of them first`,
      );
    }
    if (existing) {
      ids.set(c.key, existing.id);
      continue;
    }
    const parentId = c.parentKey ? ids.get(c.parentKey) : undefined;
    if (c.parentKey && !parentId) {
      throw new Error(
        `Category ${c.key}: parent ${c.parentKey} is not listed before it`,
      );
    }
    const created = await categories.create({
      name: c.name,
      slug: c.slug,
      description: c.description,
      parentId,
      displayOrder: c.displayOrder ?? 0,
      isActive: true,
    });
    ids.set(c.key, created.id);
  }
  console.log(`categories: ${ids.size} ready`);

  const imageFiles = fs.existsSync(imagesDir) ? fs.readdirSync(imagesDir) : [];
  let created = 0;
  let skipped = 0;
  let imageCount = 0;
  const missingImages: string[] = [];
  const rejectedImages: string[] = [];
  for (const p of data.products) {
    if (!p.sku.startsWith(PREFIX)) {
      throw new Error(`${p.sku}: demo SKUs must start with ${PREFIX}`);
    }
    const existing: { id: string; sku: string; images: string }[] =
      await dataSource.query(
        `SELECT p.id, p.sku, (SELECT count(*) FROM product_image pi WHERE pi.product_id = p.id)::text AS images
           FROM product p WHERE p.sku = $1 OR p.slug = $2 LIMIT 1`,
        [p.sku, p.slug],
      );
    if (existing.length && existing[0].sku !== p.sku) {
      throw new Error(
        `${p.sku}: slug ${p.slug} is taken by ${existing[0].sku}`,
      );
    }

    let productId: string;
    let hasImages = false;
    if (existing.length) {
      productId = existing[0].id;
      hasImages = Number(existing[0].images) > 0;
      skipped++;
    } else {
      const { category, ...rest } = p;
      const categoryId = ids.get(category);
      if (!categoryId)
        throw new Error(`${p.sku}: unknown category ${category}`);
      const dto = plainToInstance(CreateProductDto, { ...rest, categoryId });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      if (errors.length) {
        throw new Error(
          `${p.sku}: invalid product: ${errors
            .map((e) => e.toString())
            .join('; ')}`,
        );
      }
      productId = (await products.create(dto)).id;
      created++;
      if (created % 10 === 0) console.log(`  ${created} products...`);
    }

    // Images are attached once: on creation, or on a later run while the product has none.
    if (hasImages) continue;
    const files = imagesFor(p.sku, imageFiles);
    if (!files.length) {
      missingImages.push(p.sku);
      continue;
    }
    for (const [i, name] of files.entries()) {
      const buffer = fs.readFileSync(path.join(imagesDir, name));
      try {
        await images.uploadAndCreate(
          [
            {
              originalname: name,
              mimetype: mimeOf(name),
              size: buffer.length,
              buffer,
            },
          ],
          { productId, altText: p.name, isPrimary: i === 0, displayOrder: i },
        );
        imageCount++;
      } catch (error) {
        // A bad file (not an image, too large) skips that file only.
        rejectedImages.push(
          `${name}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  }
  console.log(
    `products: ${created} created, ${skipped} already there; images uploaded: ${imageCount}`,
  );
  if (missingImages.length) {
    console.log(
      `no image file yet for ${missingImages.length}: ${missingImages.join(
        ', ',
      )}`,
    );
  }
  for (const line of rejectedImages) console.log(`rejected ${line}`);
}

/** `<SKU>-<n>.<ext>` files for one product, in number order (1 is the primary image). */
function imagesFor(sku: string, files: string[]): string[] {
  const re = new RegExp(`^${sku}-(\\d+)\\.(jpe?g|png|webp|gif)$`, 'i');
  return files
    .map((f) => ({ f, m: re.exec(f) }))
    .filter((x): x is { f: string; m: RegExpExecArray } => x.m !== null)
    .sort((a, b) => Number(a.m[1]) - Number(b.m[1]))
    .map((x) => x.f);
}

function mimeOf(file: string): string {
  const ext = path.extname(file).slice(1).toLowerCase();
  return ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
}

async function purgeDemo(dataSource: DataSource, storage: StorageService) {
  const like = `${PREFIX}%`;
  const keys: { image_key: string }[] = await dataSource.query(
    `SELECT pi.image_key FROM product_image pi JOIN product p ON p.id = pi.product_id WHERE p.sku LIKE $1`,
    [like],
  );
  await dataSource.transaction(async (m) => {
    // product_image has no ON DELETE CASCADE. Options, variants, attributes and
    // cart lines cascade; order lines keep their snapshot (ON DELETE SET NULL).
    await m.query(
      `DELETE FROM product_image WHERE product_id IN (SELECT id FROM product WHERE sku LIKE $1)`,
      [like],
    );
    const unlinked: { n: string }[] = await m.query(
      `SELECT count(*)::text AS n FROM order_item WHERE product_id IN (SELECT id FROM product WHERE sku LIKE $1)`,
      [like],
    );
    const res: [unknown[], number] = await m.query(
      `DELETE FROM product WHERE sku LIKE $1`,
      [like],
    );
    console.log(
      `deleted ${res[1]} demo products (${unlinked[0].n} order lines keep their snapshot)`,
    );
  });
  for (let i = 0; i < keys.length; i += 100) {
    await storage.remove(keys.slice(i, i + 100).map((k) => k.image_key));
  }
  console.log(`removed ${keys.length} image files`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
