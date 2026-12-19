import { describe, expect, it } from "vitest";
import { describeProductChange, describeTransactionChange, type TransactionSnapshot } from "./describe";

const trx = (over: Partial<TransactionSnapshot> = {}): TransactionSnapshot => ({
  type: "masuk",
  trx_date: "2026-12-01",
  party_name: "CV Kayu",
  note: null,
  deleted_at: null,
  items: [
    { product_id: "a", code: "N0001", name: "Polibox", qty: 5, unit_price: 1000000 },
    { product_id: "b", code: "N0002", name: "Contac", qty: 2, unit_price: 0 },
  ],
  ...over,
});

describe("describeTransactionChange", () => {
  it("summarises a new transaction", () => {
    expect(describeTransactionChange("create", null, trx())).toEqual([
      "Masuk, 1 Des 2026",
      "N0001 × 5 @ Rp 1.000.000",
      "N0002 × 2 @ Rp 0",
    ]);
  });

  it("lists every field and item change of an edit", () => {
    const after = trx({
      type: "keluar",
      trx_date: "2026-12-03",
      party_name: "Bu Sari",
      note: "lunas",
      items: [
        { product_id: "a", code: "N0001", name: "Polibox", qty: 4, unit_price: 1200000 },
        { product_id: "c", code: "N0003", name: "LBP", qty: 1, unit_price: 0 },
      ],
    });
    expect(describeTransactionChange("update", trx(), after)).toEqual([
      "Jenis: Masuk → Keluar",
      "Tanggal: 1 Des 2026 → 3 Des 2026",
      'Supplier/pembeli: "CV Kayu" → "Bu Sari"',
      'Catatan: (kosong) → "lunas"',
      "Barang dihapus: N0002 × 2 @ Rp 0",
      "N0001 jumlah: 5 → 4",
      "N0001 harga: Rp 1.000.000 → Rp 1.200.000",
      "Barang ditambah: N0003 × 1 @ Rp 0",
    ]);
  });

  it("says so when an edit changed nothing", () => {
    expect(describeTransactionChange("update", trx(), trx())).toEqual(["Disimpan tanpa perubahan isi."]);
  });

  it("describes a delete", () => {
    expect(describeTransactionChange("delete", trx(), trx({ deleted_at: "2026-12-05T00:00:00Z" }))[0]).toMatch(
      /dihapus/,
    );
  });
});

describe("describeProductChange", () => {
  const p = { code: "N0001", name: "Napolly Polibox", model_type: "PB146-546", is_active: true };
  it("covers create, update and delete", () => {
    expect(describeProductChange("create", null, p)).toEqual(["N0001 · Napolly Polibox · PB146-546"]);
    expect(describeProductChange("update", p, { ...p, model_type: null, is_active: false })).toEqual([
      'Tipe model: "PB146-546" → (kosong)',
      "Status: Aktif → Nonaktif",
    ]);
    expect(describeProductChange("delete", p, null)).toEqual(["Barang N0001 dihapus."]);
  });
});
