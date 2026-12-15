import { Injectable } from '@nestjs/common';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { Product } from 'src/app/product/entities/product.entity';
import { ProductImage } from 'src/app/product-image/entities/product-image.entity';
import { apiBadRequest } from 'src/shared/helpers/api-i18n';
import { resolveVariantUnitPrice } from 'src/shared/utils/product.-price.util';
import { EntityManager, In } from 'typeorm';
import { MAX_ORDER_ITEM_QUANTITY } from './order.constants';

export interface LineInput {
  productId: string;
  variantId: string | null;
  quantity: number;
}

/** A purchasable line priced from the current catalog. */
export interface ResolvedLine {
  productId: string;
  variantId: string | null;
  quantity: number;
  productName: string;
  variantName: string | null;
  sku: string;
  imageKey: string | null;
  unitPrice: number;
}

export const roundMoney = (value: number) => Math.round(value * 100) / 100;

const lineKey = (productId: string, variantId: string | null) =>
  `${productId}:${variantId ?? ''}`;

/**
 * Prices order lines and moves stock. Stock is taken with conditional
 * UPDATEs (`stock >= quantity`), so two orders racing for the last unit
 * cannot both succeed; a product with variants keeps the sum of its active
 * variants' stock, as the catalog maintains it.
 */
@Injectable()
export class OrderLinesService {
  /** Same product + variant twice adds up into one line. */
  mergeInputs(inputs: LineInput[]): LineInput[] {
    const merged = new Map<string, LineInput>();
    for (const input of inputs) {
      const key = lineKey(input.productId, input.variantId);
      const existing = merged.get(key);
      if (existing) existing.quantity += input.quantity;
      else merged.set(key, { ...input });
    }
    for (const line of merged.values()) {
      if (line.quantity > MAX_ORDER_ITEM_QUANTITY) {
        apiBadRequest(
          `Tối đa ${MAX_ORDER_ITEM_QUANTITY} sản phẩm cho mỗi dòng hàng`,
        );
      }
    }
    return [...merged.values()];
  }

  /** Validates every line against the catalog and prices it. */
  async resolve(
    manager: EntityManager,
    inputs: LineInput[],
  ): Promise<ResolvedLine[]> {
    const productIds = [...new Set(inputs.map((line) => line.productId))];
    const variantIds = inputs
      .map((line) => line.variantId)
      .filter((id): id is string => Boolean(id));

    const [products, variants, images] = await Promise.all([
      manager.find(Product, { where: { id: In(productIds) } }),
      variantIds.length
        ? manager.find(ProductVariant, {
            where: { id: In(variantIds) },
            relations: { optionValues: { optionValue: { option: true } } },
          })
        : Promise.resolve([] as ProductVariant[]),
      manager.find(ProductImage, {
        where: { productId: In(productIds), isPrimary: true },
      }),
    ]);
    const productById = new Map(products.map((p) => [p.id, p]));
    const variantById = new Map(variants.map((v) => [v.id, v]));
    const imageByProduct = new Map(
      images.map((image) => [image.productId, image.imageKey]),
    );

    return inputs.map((input) => {
      const product = productById.get(input.productId);
      if (!product) apiBadRequest('Sản phẩm không tồn tại hoặc đã bị xóa');
      if (!product.isActive) {
        apiBadRequest(`Sản phẩm "${product.name}" đã ngừng kinh doanh`);
      }

      let variant: ProductVariant | null = null;
      if (product.hasVariants) {
        if (!input.variantId) {
          apiBadRequest(`Vui lòng chọn phiên bản cho "${product.name}"`);
        }
        variant = variantById.get(input.variantId) ?? null;
        if (!variant || variant.productId !== product.id) {
          apiBadRequest(`Phiên bản không thuộc sản phẩm "${product.name}"`);
        }
        if (!variant.isActive) {
          apiBadRequest(`Phiên bản của "${product.name}" đã ngừng bán`);
        }
      } else if (input.variantId) {
        apiBadRequest(`Sản phẩm "${product.name}" không có phiên bản để chọn`);
      }

      const options = (variant?.optionValues ?? [])
        .filter((link) => link.optionValue?.option)
        .sort(
          (a, b) =>
            a.optionValue.option.displayOrder -
            b.optionValue.option.displayOrder,
        )
        .map((link) => link.optionValue.label || link.optionValue.value);

      return {
        productId: product.id,
        variantId: variant?.id ?? null,
        quantity: input.quantity,
        productName: product.name,
        variantName: options.length ? options.join(' / ') : null,
        sku: variant?.sku ?? product.sku,
        imageKey: variant?.imageUrl || imageByProduct.get(product.id) || null,
        unitPrice: roundMoney(resolveVariantUnitPrice(product, variant)),
      };
    });
  }

  /** Takes stock for every line, or throws 400 naming the first short line. */
  async reserve(
    manager: EntityManager,
    lines: Array<{
      productId: string;
      variantId: string | null;
      quantity: number;
      productName?: string;
    }>,
  ): Promise<void> {
    // A fixed order keeps concurrent orders from deadlocking on stock rows.
    const sorted = [...lines].sort((a, b) =>
      lineKey(a.productId, a.variantId).localeCompare(
        lineKey(b.productId, b.variantId),
      ),
    );
    for (const line of sorted) {
      const table = line.variantId ? ProductVariant : Product;
      const id = line.variantId ?? line.productId;
      const result = await manager
        .createQueryBuilder()
        .update(table)
        .set({ stockQuantity: () => 'stock_quantity - :quantity' })
        .where('id = :id AND stock_quantity >= :quantity', {
          id,
          quantity: line.quantity,
        })
        .execute();
      if (!result.affected) {
        const row = await manager.findOne(table, {
          where: { id },
          select: { id: true, stockQuantity: true },
          withDeleted: true,
        });
        const stock = row?.stockQuantity ?? 0;
        const name = line.productName ? `"${line.productName}" ` : '';
        apiBadRequest(
          stock > 0
            ? `Sản phẩm ${name}chỉ còn ${stock} trong kho`
            : `Sản phẩm ${name}đã hết hàng`,
        );
      }
      if (line.variantId) await this.syncProductStock(manager, line.productId);
    }
  }

  /** Gives stock back, e.g. when an order is cancelled or a line removed. */
  async release(
    manager: EntityManager,
    lines: Array<{
      productId: string | null;
      variantId: string | null;
      quantity: number;
    }>,
  ): Promise<void> {
    const sorted = [...lines].sort((a, b) =>
      lineKey(a.productId ?? '', a.variantId).localeCompare(
        lineKey(b.productId ?? '', b.variantId),
      ),
    );
    for (const line of sorted) {
      // A line whose product or variant was hard-deleted has nothing to restore.
      if (line.variantId) {
        await manager
          .createQueryBuilder()
          .update(ProductVariant)
          .set({ stockQuantity: () => 'stock_quantity + :quantity' })
          .where('id = :id', { id: line.variantId, quantity: line.quantity })
          .execute();
        if (line.productId) {
          await this.syncProductStock(manager, line.productId);
        }
      } else if (line.productId) {
        await manager
          .createQueryBuilder()
          .update(Product)
          .set({ stockQuantity: () => 'stock_quantity + :quantity' })
          .where('id = :id', { id: line.productId, quantity: line.quantity })
          .execute();
      }
    }
  }

  private async syncProductStock(manager: EntityManager, productId: string) {
    await manager.query(
      `UPDATE "product" SET "stock_quantity" = (
         SELECT COALESCE(SUM("stock_quantity"), 0) FROM "product_variant"
         WHERE "product_id" = $1 AND "is_active" = true
       ) WHERE "id" = $1`,
      [productId],
    );
  }
}
