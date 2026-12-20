import { createTranslator } from "next-intl";
import type { MessageTree } from "@/types/api.type";

/** `{ header: { home: "Trang chủ" } }` → `{ "header.home": "Trang chủ" }`. */
export function flattenMessages(
  tree: MessageTree,
  prefix = "",
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === "string") out[prefix + key] = value;
    else flattenMessages(value, `${prefix}${key}.`, out);
  }
  return out;
}

export function unflattenMessages(flat: Record<string, string>): MessageTree {
  const tree: MessageTree = {};
  for (const [path, text] of Object.entries(flat)) {
    const keys = path.split(".");
    const last = keys.pop() as string;
    let node = tree;
    for (const key of keys) {
      const next = node[key];
      node = typeof next === "object" ? next : ((node[key] = {}) as MessageTree);
    }
    node[last] = text;
  }
  return tree;
}

/**
 * The admin's texts over the ones in the message file. Only texts the file
 * has are replaced, so stale or mistyped keys cannot break a component.
 */
export function mergeMessages(
  base: MessageTree,
  overrides: MessageTree,
): MessageTree {
  const merged = { ...base };
  for (const key of Object.keys(base)) {
    const own = base[key];
    const override = Object.hasOwn(overrides, key) ? overrides[key] : undefined;
    if (typeof own === "string") {
      if (typeof override === "string" && override.trim()) merged[key] = override;
    } else if (typeof override === "object" && override !== null) {
      merged[key] = mergeMessages(own, override);
    }
  }
  return merged;
}

/** `{name}` and `{count, plural, …}` variables, and `<b>` tags, of a text. */
function placeholdersOf(text: string) {
  return {
    names: [...text.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]),
    tags: [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]),
  };
}

/**
 * Whether `text` can stand in for `original`: valid ICU syntax, and no
 * variable or tag the component does not supply.
 */
export function isValidOverride(
  text: string,
  original: string,
  locale: string,
): boolean {
  const { names, tags } = placeholdersOf(original);
  let valid = true;
  const t = createTranslator({
    locale,
    messages: { text },
    onError: () => {
      valid = false;
    },
    getMessageFallback: () => "",
  });
  t.markup("text", {
    ...Object.fromEntries(names.map((name) => [name, 1])),
    ...Object.fromEntries(tags.map((tag) => [tag, (chunks: string) => chunks])),
  });
  return valid;
}
