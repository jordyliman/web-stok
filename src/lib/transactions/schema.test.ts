import { describe, expect, it } from "vitest";
import { transactionSchema } from "./schema";

const A = "8f8b1d1e-2f63-4a6b-9a40-0f1d6c1b2a01";
const B = "8f8b1d1e-2f63-4a6b-9a40-0f1d6c1b2a02";

const base = { type: "keluar" as const, trx_date: "2026-12-05", party_name: " Bu Sari ", note: "" };

function messages(input: unknown) {
  const result = transactionSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
}

describe("transactionSchema", () => {
  it("turns the form strings into numbers and trims text", () => {
    const result = transactionSchema.parse({
      ...base,
      items: [
        { product_id: A, qty: "2", unit_price: "1500000" },
        { product_id: B, qty: " 1 ", unit_price: "" },
      ],
    });
    expect(result.party_name).toBe("Bu Sari");
    expect(result.items).toEqual([
      { product_id: A, qty: 2, unit_price: 1500000 },
      { product_id: B, qty: 1, unit_price: 0 },
    ]);
  });

  it("rejects bad quantities and prices", () => {
    expect(messages({ ...base, items: [{ product_id: A, qty: "0", unit_price: "" }] })).toEqual([
      "items.0.qty: Jumlah harus lebih dari 0.",
    ]);
    expect(messages({ ...base, items: [{ product_id: A, qty: "1,5", unit_price: "" }] })).toEqual([
      "items.0.qty: Jumlah harus bilangan bulat.",
    ]);
    expect(messages({ ...base, items: [{ product_id: A, qty: "1", unit_price: "1.500.000" }] })).toEqual([
      "items.0.unit_price: Harga harus bilangan bulat tanpa titik atau koma.",
    ]);
    expect(messages({ ...base, items: [{ product_id: "", qty: "1", unit_price: "" }] })).toEqual([
      "items.0.product_id: Pilih barang.",
    ]);
  });

  it("rejects an empty list, a bad date and the same product twice", () => {
    expect(messages({ ...base, items: [] })).toEqual(["items: Transaksi harus berisi minimal 1 barang."]);
    expect(messages({ ...base, trx_date: "2026-02-30", items: [{ product_id: A, qty: "1", unit_price: "" }] })).toEqual([
      "trx_date: Tanggal tidak valid.",
    ]);
    expect(
      messages({
        ...base,
        items: [
          { product_id: A, qty: "1", unit_price: "" },
          { product_id: A, qty: "2", unit_price: "" },
        ],
      }),
    ).toEqual(["items.1.product_id: Barang ini sudah dipilih di baris lain."]);
  });
});
