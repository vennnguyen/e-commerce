import { BadRequestException } from '@nestjs/common';

export interface OptionInput {
  name: string;
  values: { value: string }[];
}

export interface VariantInput {
  sku: string;
  optionValues: string[];
}

/** The option value a variant picks for one option. */
export interface VariantSelection {
  option: string;
  value: string;
}

function fail(message: string): never {
  throw new BadRequestException(message);
}

/** Options and variants describe one set of combinations, so they travel together. */
export function assertOptionsWithVariants(
  options: unknown[] | undefined,
  variants: unknown[] | undefined,
): void {
  if ((options === undefined) !== (variants === undefined)) {
    fail('options và variants phải được gửi cùng nhau');
  }
}

/**
 * Checks a product's options and variants against each other and returns,
 * for each variant (same order), the value it picks for every option (in
 * option order).
 *
 * Rules: option names are unique; option values are unique across the whole
 * product (so a value string identifies exactly one option); every variant
 * picks exactly one value per option; variant SKUs and value combinations
 * are unique.
 */
export function resolveVariantSelections(
  options: OptionInput[],
  variants: VariantInput[],
): VariantSelection[][] {
  const optionNames = new Set<string>();
  const optionByValue = new Map<string, string>();

  for (const option of options) {
    if (optionNames.has(option.name)) {
      fail(`Option "${option.name}" bị trùng`);
    }
    optionNames.add(option.name);

    for (const { value } of option.values) {
      if (optionByValue.has(value)) {
        fail(`Giá trị "${value}" bị trùng giữa các option của sản phẩm`);
      }
      optionByValue.set(value, option.name);
    }
  }

  if (variants.length > 0 && options.length === 0) {
    fail('Sản phẩm có biến thể phải khai báo options');
  }

  const skus = new Set<string>();
  const combinations = new Map<string, string>();

  return variants.map(({ sku, optionValues }) => {
    if (skus.has(sku)) {
      fail(`SKU biến thể "${sku}" bị trùng`);
    }
    skus.add(sku);

    const valueByOption = new Map<string, string>();
    for (const value of optionValues) {
      const option = optionByValue.get(value);
      if (!option) {
        fail(`Biến thể "${sku}": giá trị "${value}" không thuộc option nào`);
      }
      if (valueByOption.has(option)) {
        fail(
          `Biến thể "${sku}": chỉ được chọn 1 giá trị cho option "${option}"`,
        );
      }
      valueByOption.set(option, value);
    }

    const missing = options
      .filter((option) => !valueByOption.has(option.name))
      .map((option) => `"${option.name}"`);
    if (missing.length > 0) {
      fail(`Biến thể "${sku}": thiếu giá trị cho option ${missing.join(', ')}`);
    }

    const selection = options.map((option) => ({
      option: option.name,
      value: valueByOption.get(option.name),
    }));

    const key = selection.map((s) => s.value).join('\u0000');
    const duplicateOf = combinations.get(key);
    if (duplicateOf) {
      fail(
        `Biến thể "${sku}" trùng tổ hợp giá trị với biến thể "${duplicateOf}"`,
      );
    }
    combinations.set(key, sku);

    return selection;
  });
}
