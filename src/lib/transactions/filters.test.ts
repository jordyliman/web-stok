import { describe, expect, it } from "vitest";
import { parseTransactionFilters } from "./filters";

describe("parseTransactionFilters", () => {
  it("reads valid values", () => {
    expect(
      parseTransactionFilters({
        dari: "2026-12-01",
        sampai: "2026-12-31",
        jenis: "keluar",
        barang: "8f8b1d1e-2f63-4a6b-9a40-0f1d6c1b2a01",
        dihapus: "1",
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      type: "keluar",
      productId: "8f8b1d1e-2f63-4a6b-9a40-0f1d6c1b2a01",
      includeDeleted: true,
    });
  });

  it("ignores missing or bad values", () => {
    expect(parseTransactionFilters({ dari: "kemarin", jenis: "retur", barang: "x", dihapus: "ya" })).toEqual({
      from: null,
      to: null,
      type: null,
      productId: null,
      includeDeleted: false,
    });
  });
});
