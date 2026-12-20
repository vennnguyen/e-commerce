import { ConflictException, Injectable } from '@nestjs/common';
import { CreateProductAttributeDto } from 'src/app/product/dto/create-product-attribute.dto';
import { CreateProductOptionDto } from 'src/app/product/dto/create-product-option.dto';
import { CreateProductVariantDto } from 'src/app/product/dto/create-product-variant.dto';
import { ProductAttribute } from 'src/app/product/entities/product-attribute.entity';
import { ProductOptionValue } from 'src/app/product/entities/product-option-value.entity';
import { ProductOption } from 'src/app/product/entities/product-option.entity';
import { ProductVariant } from 'src/app/product/entities/product-variant.entity';
import { VariantOptionValue } from 'src/app/product/entities/variant-option-value.entity';
import {
  resolveVariantSelections,
  VariantSelection,
} from 'src/app/product/product-variant.validation';
import { EntityManager, In, Not } from 'typeorm';

/**
 * Writes a product's options, variants and attributes. Every method takes the
 * EntityManager of the caller's transaction.
 *
 * Rows are matched by natural key (option name, option value, variant SKU, an
 * attribute's texts) so that an update keeps their ids: carts and orders refer
 * to variants, and translations to all of the others. Rows missing from the
 * payload are deleted, and their translations with them.
 */
@Injectable()
export class ProductVariantService {
  async syncOptionsAndVariants(
    manager: EntityManager,
    productId: string,
    options: CreateProductOptionDto[],
    variants: CreateProductVariantDto[],
  ): Promise<void> {
    const selections = resolveVariantSelections(options, variants);
    await this.assertVariantSkusAvailable(
      manager,
      productId,
      variants.map((v) => v.sku),
    );

    const valueIds = await this.syncOptions(manager, productId, options);
    await this.syncVariants(manager, productId, variants, selections, valueIds);
  }

  async replaceAttributes(
    manager: EntityManager,
    productId: string,
    attributes: CreateProductAttributeDto[],
  ): Promise<void> {
    const stale = await manager.find(ProductAttribute, {
      where: { productId },
    });

    for (const [index, dto] of attributes.entries()) {
      const fields = {
        productId,
        key: dto.key,
        value: dto.value,
        group: dto.group ?? null,
        displayOrder: dto.displayOrder ?? index,
        isFilterable: dto.isFilterable ?? false,
      };
      // A changed value is a new attribute: its old translation is wrong now.
      const current = stale.findIndex(
        (row) =>
          row.key === fields.key &&
          row.value === fields.value &&
          (row.group || null) === (fields.group || null),
      );
      if (current === -1) {
        await manager.save(manager.create(ProductAttribute, fields));
      } else {
        const [{ id }] = stale.splice(current, 1);
        await manager.update(ProductAttribute, id, fields);
      }
    }

    if (stale.length > 0) {
      await manager.delete(ProductAttribute, {
        id: In(stale.map((row) => row.id)),
      });
    }
  }

  /** Total stock of the product's active variants. */
  async sumActiveVariantStock(
    manager: EntityManager,
    productId: string,
  ): Promise<number> {
    const row = await manager
      .createQueryBuilder(ProductVariant, 'variant')
      .select('COALESCE(SUM(variant.stockQuantity), 0)', 'total')
      .where('variant.productId = :productId', { productId })
      .andWhere('variant.isActive = true')
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  private async assertVariantSkusAvailable(
    manager: EntityManager,
    productId: string,
    skus: string[],
  ): Promise<void> {
    if (skus.length === 0) return;

    const taken = await manager.find(ProductVariant, {
      where: { sku: In(skus), productId: Not(productId) },
      select: { sku: true },
    });
    if (taken.length > 0) {
      throw new ConflictException(
        `SKU biến thể đã được dùng: ${taken.map((v) => v.sku).join(', ')}`,
      );
    }
  }

  /** Upserts options and their values. Returns the id of each option value, by value. */
  private async syncOptions(
    manager: EntityManager,
    productId: string,
    options: CreateProductOptionDto[],
  ): Promise<Map<string, string>> {
    const existing = await manager.find(ProductOption, {
      where: { productId },
      relations: { values: true },
    });
    const valueIds = new Map<string, string>();
    const keptOptionIds = new Set<string>();

    for (const [optionIndex, dto] of options.entries()) {
      const current = existing.find((o) => o.name === dto.name);
      const fields = {
        productId,
        name: dto.name,
        type: dto.type ?? 'text',
        displayOrder: dto.displayOrder ?? optionIndex,
      };

      let optionId: string;
      if (current) {
        await manager.update(ProductOption, current.id, fields);
        optionId = current.id;
      } else {
        optionId = (await manager.save(manager.create(ProductOption, fields)))
          .id;
      }
      keptOptionIds.add(optionId);

      const currentValues = current?.values ?? [];
      const keptValueIds = new Set<string>();

      for (const [valueIndex, valueDto] of dto.values.entries()) {
        const currentValue = currentValues.find(
          (v) => v.value === valueDto.value,
        );
        const valueFields = {
          optionId,
          value: valueDto.value,
          label: valueDto.label,
          priceModifier: valueDto.priceModifier ?? null,
          displayOrder: valueDto.displayOrder ?? valueIndex,
          metadata: valueDto.metadata ?? null,
        };

        let valueId: string;
        if (currentValue) {
          await manager.update(
            ProductOptionValue,
            currentValue.id,
            valueFields,
          );
          valueId = currentValue.id;
        } else {
          valueId = (
            await manager.save(manager.create(ProductOptionValue, valueFields))
          ).id;
        }
        keptValueIds.add(valueId);
        valueIds.set(valueDto.value, valueId);
      }

      const staleValueIds = currentValues
        .map((v) => v.id)
        .filter((id) => !keptValueIds.has(id));
      if (staleValueIds.length > 0) {
        await manager.delete(ProductOptionValue, { id: In(staleValueIds) });
      }
    }

    const staleOptionIds = existing
      .map((o) => o.id)
      .filter((id) => !keptOptionIds.has(id));
    if (staleOptionIds.length > 0) {
      // Cascades to their values and to variant links.
      await manager.delete(ProductOption, { id: In(staleOptionIds) });
    }

    return valueIds;
  }

  private async syncVariants(
    manager: EntityManager,
    productId: string,
    variants: CreateProductVariantDto[],
    selections: VariantSelection[][],
    valueIds: Map<string, string>,
  ): Promise<void> {
    const existing = await manager.find(ProductVariant, {
      where: { productId },
      select: { id: true, sku: true },
    });
    const keptVariantIds = new Set<string>();

    for (const [index, dto] of variants.entries()) {
      const current = existing.find((v) => v.sku === dto.sku);
      // PUT semantics: an omitted field resets to its default.
      const fields = {
        productId,
        sku: dto.sku,
        slug: dto.slug ?? null,
        barcode: dto.barcode ?? null,
        price: dto.price ?? null,
        compareAtPrice: dto.compareAtPrice ?? null,
        stockQuantity: dto.stockQuantity ?? 0,
        lowStockThreshold: dto.lowStockThreshold ?? 0,
        weight: dto.weight ?? null,
        imageUrl: dto.imageUrl ?? null,
        isActive: dto.isActive ?? true,
      };

      let variantId: string;
      if (current) {
        await manager.update(ProductVariant, current.id, fields);
        variantId = current.id;
      } else {
        variantId = (await manager.save(manager.create(ProductVariant, fields)))
          .id;
      }
      keptVariantIds.add(variantId);

      await manager.delete(VariantOptionValue, { variantId });
      await manager.insert(
        VariantOptionValue,
        selections[index].map(({ value }) => ({
          variantId,
          optionValueId: valueIds.get(value),
        })),
      );
    }

    const staleVariantIds = existing
      .map((v) => v.id)
      .filter((id) => !keptVariantIds.has(id));
    if (staleVariantIds.length > 0) {
      await manager.delete(ProductVariant, { id: In(staleVariantIds) });
    }
  }
}
