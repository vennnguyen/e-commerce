import { BadRequestException } from '@nestjs/common';

/**
 * The language of the catalog's own columns. It needs no translations: they
 * are the fallback for every other language.
 */
export const DEFAULT_LOCALE = 'vi';

export const CONFIG_SOURCES = [
  'ecommerce-frontend',
  'ecommerce-landing-page',
  'ecommerce-backend',
] as const;
export type ConfigSource = (typeof CONFIG_SOURCES)[number];

/** Nested UI texts, e.g. `{ header: { home: 'Trang chủ' } }`. */
export interface Messages {
  [key: string]: string | Messages;
}

/** `en-US`, `EN` → `en`: the same rule as the frontend's locale cookie. */
export function normalizeLocaleCode(code: string): string {
  return code.trim().toLowerCase().split('-')[0];
}

const MAX_DEPTH = 8;

/**
 * Checks admin-written UI texts: objects down to string leaves. Keys may not
 * contain a dot (next-intl uses it to separate levels), and `__proto__` & co
 * are refused because the frontend merges these objects into its own.
 */
export function assertMessages(
  value: unknown,
  path = '',
  depth = 0,
): asserts value is Messages {
  const at = path || 'configJson';
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException(
      `"${at}" phải là một object hoặc chuỗi văn bản`,
    );
  }
  if (depth > MAX_DEPTH) {
    throw new BadRequestException(`"${at}" lồng quá nhiều cấp`);
  }
  for (const [key, child] of Object.entries(value)) {
    if (
      !key ||
      key.includes('.') ||
      ['__proto__', 'constructor', 'prototype'].includes(key)
    ) {
      throw new BadRequestException(`Khóa "${key}" trong "${at}" không hợp lệ`);
    }
    if (typeof child === 'string') continue;
    assertMessages(child, path ? `${path}.${key}` : key, depth + 1);
  }
}
