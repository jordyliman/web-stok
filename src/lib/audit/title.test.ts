import { describe, expect, it } from "vitest";
import type { AuditEntry } from "@/lib/types";
import { auditEntryTitle } from "./title";

const base = { id: 1, changed_at: "2026-12-01T00:00:00Z", changed_by_name: "Jordy", entity_id: "abc" };

describe("auditEntryTitle", () => {
  it("names a transaction by type and date and links to it", () => {
    const entry: AuditEntry = {
      ...base,
      entity: "transaction",
      action: "delete",
      before: { type: "keluar", trx_date: "2026-12-05" },
      after: { type: "keluar", trx_date: "2026-12-05" },
    };
    expect(auditEntryTitle(entry)).toEqual({ title: "Transaksi Keluar 5 Des 2026", href: "/transaksi/abc" });
  });

  it("names a product by code; a deleted product has no link", () => {
    const product = { code: "N0001", name: "x", model_type: null, is_active: true };
    expect(auditEntryTitle({ ...base, entity: "product", action: "update", before: product, after: product })).toEqual({
      title: "Barang N0001",
      href: "/barang/abc",
    });
    expect(auditEntryTitle({ ...base, entity: "product", action: "delete", before: product, after: null }).href).toBeNull();
  });
});
