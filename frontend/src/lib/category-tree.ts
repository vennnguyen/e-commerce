export interface CategoryNode {
  id: string;
  name: string;
  parentId: string | null;
}

/** Depth-first order with each category's depth, for indented selects. */
export function flattenCategoryTree<T extends CategoryNode>(
  categories: T[],
): Array<T & { depth: number }> {
  const byParent = new Map<string | null, T[]>();
  const ids = new Set(categories.map((c) => c.id));
  for (const category of categories) {
    // A parent that is missing (e.g. inactive) makes the child a root.
    const parent =
      category.parentId && ids.has(category.parentId) ? category.parentId : null;
    byParent.set(parent, [...(byParent.get(parent) ?? []), category]);
  }

  const out: Array<T & { depth: number }> = [];
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const category of byParent.get(parent) ?? []) {
      if (seen.has(category.id)) continue; // guards against cycles
      seen.add(category.id);
      out.push({ ...category, depth });
      walk(category.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}
