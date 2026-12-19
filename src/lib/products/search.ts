import type { ProductWithStock } from "@/lib/types";

/** Case-insensitive match on code, name or model type; every word must match. */
export function filterProducts(products: ProductWithStock[], query: string): ProductWithStock[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return products;
  return products.filter((p) => {
    const haystack = `${p.code} ${p.name} ${p.model_type ?? ""}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}
