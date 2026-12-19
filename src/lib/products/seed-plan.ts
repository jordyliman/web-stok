import type { ProductRow } from "./csv";

export type ExistingProduct = {
  id: string;
  code: string;
  name: string;
  model_type: string | null;
  is_active: boolean;
};

export type SeedPlan = {
  create: ProductRow[];
  update: { id: string; is_active: boolean; from: ExistingProduct; to: ProductRow }[];
  unchanged: ProductRow[];
};

/**
 * Compare the CSV with the products already in the database, matching on code
 * (letter case ignored). New codes are created, changed names or types are
 * updated, and nothing is ever deactivated or deleted, so running the seed
 * twice is safe.
 */
export function planSeed(rows: ProductRow[], existing: ExistingProduct[]): SeedPlan {
  const byCode = new Map(existing.map((p) => [p.code.toLowerCase(), p]));
  const plan: SeedPlan = { create: [], update: [], unchanged: [] };
  for (const row of rows) {
    const current = byCode.get(row.code.toLowerCase());
    if (!current) {
      plan.create.push(row);
    } else if (
      current.code !== row.code ||
      current.name !== row.name ||
      (current.model_type ?? null) !== row.model_type
    ) {
      plan.update.push({ id: current.id, is_active: current.is_active, from: current, to: row });
    } else {
      plan.unchanged.push(row);
    }
  }
  return plan;
}
