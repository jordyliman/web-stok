import { parseCsv } from "@/lib/csv";

export type ProductRow = { code: string; name: string; model_type: string | null };

const HEADER = ["code", "name", "model_type"] as const;

/**
 * Read the owner's product list (columns code, name, model_type).
 * Returns every problem found, with its line number, instead of stopping at
 * the first one, so the file can be fixed in one go.
 */
export function parseProductCsv(text: string): { rows: ProductRow[]; errors: string[] } {
  const errors: string[] = [];
  let table: string[][];
  try {
    table = parseCsv(text);
  } catch (error) {
    return { rows: [], errors: [(error as Error).message] };
  }
  if (table.length === 0) return { rows: [], errors: ["File CSV kosong."] };

  const header = table[0].map((h) => h.trim().toLowerCase());
  if (header.length !== HEADER.length || HEADER.some((h, i) => header[i] !== h)) {
    return {
      rows: [],
      errors: [`Baris judul harus "${HEADER.join(",")}", ditemukan "${table[0].join(",")}".`],
    };
  }

  const rows: ProductRow[] = [];
  const seen = new Map<string, number>();
  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    if (cells.length !== HEADER.length) {
      errors.push(`Baris ${line}: harus ada ${HEADER.length} kolom, ditemukan ${cells.length}.`);
      return;
    }
    const [code, name, modelType] = cells.map((c) => c.trim());
    if (!code) errors.push(`Baris ${line}: kode kosong.`);
    if (!name) errors.push(`Baris ${line}: nama kosong.`);
    if (!code || !name) return;

    const key = code.toLowerCase();
    const first = seen.get(key);
    if (first !== undefined) {
      errors.push(`Baris ${line}: kode ${code} sudah ada di baris ${first}.`);
      return;
    }
    seen.set(key, line);
    rows.push({ code, name, model_type: modelType || null });
  });

  return { rows, errors };
}
