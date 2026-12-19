import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, connect, createUser, deleteTransaction, saveProduct, saveTransaction } from "./helpers";

let db: Client;
let user: string;

beforeAll(async () => {
  db = await connect();
  user = await createUser(db, "Pemilik Daftar");
});

afterAll(async () => {
  await db.end();
});

type Row = {
  id: string;
  type: string;
  trx_date: string;
  party_name: string | null;
  created_by_name: string;
  deleted_at: string | null;
  total_qty: string;
  total_value: string;
  items: { code: string; qty: number; unit_price: number }[];
};

function list(args: {
  from?: string;
  to?: string;
  type?: string;
  productId?: string;
  includeDeleted?: boolean;
}) {
  return asUser(db, user, async (c) => {
    const { rows } = await c.query<Row>(
      `select id, type, trx_date::text, party_name, created_by_name, deleted_at,
              total_qty::text, total_value::text, items
       from public.list_transactions($1, $2, $3, $4, $5)`,
      [args.from ?? null, args.to ?? null, args.type ?? null, args.productId ?? null, args.includeDeleted ?? false],
    );
    return rows;
  });
}

describe("list_transactions", () => {
  it("filters by product, type, date range and deleted, newest first, with totals", async () => {
    const a = await saveProduct(db, user);
    const b = await saveProduct(db, user);
    const awal = await saveTransaction(db, user, {
      type: "stok_awal",
      date: "2026-10-01",
      items: [
        { product_id: a.id, qty: 10 },
        { product_id: b.id, qty: 4 },
      ],
    });
    const keluar = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-10-05",
      party: "Pak Budi",
      items: [
        { product_id: a.id, qty: 2, unit_price: 1500000 },
        { product_id: b.id, qty: 1, unit_price: 900000 },
      ],
    });
    const masuk = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-10-09",
      items: [{ product_id: b.id, qty: 3, unit_price: 700000 }],
    });
    const hapus = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-10-10",
      items: [{ product_id: a.id, qty: 1 }],
    });
    await deleteTransaction(db, user, hapus);

    const forA = await list({ productId: a.id });
    expect(forA.map((r) => r.id)).toEqual([keluar, awal]);

    const forAWithDeleted = await list({ productId: a.id, includeDeleted: true });
    expect(forAWithDeleted.map((r) => r.id)).toEqual([hapus, keluar, awal]);
    expect(forAWithDeleted[0].deleted_at).not.toBeNull();

    const sale = forA[0];
    expect(sale.type).toBe("keluar");
    expect(sale.party_name).toBe("Pak Budi");
    expect(sale.created_by_name).toBe("Pemilik Daftar");
    expect(sale.total_qty).toBe("3");
    expect(sale.total_value).toBe(String(2 * 1500000 + 900000));
    // Items are listed in full, not only the filtered product.
    expect(sale.items.map((i) => i.code)).toEqual([a.code, b.code].sort());

    const forB = await list({ productId: b.id, type: "masuk" });
    expect(forB.map((r) => r.id)).toEqual([masuk]);

    const range = await list({ productId: b.id, from: "2026-10-02", to: "2026-10-09" });
    expect(range.map((r) => r.id)).toEqual([masuk, keluar]);
  });

  it("cannot be called by anon", async () => {
    await db.query("begin");
    await db.query("set local role anon");
    await expect(db.query("select * from public.list_transactions()")).rejects.toMatchObject({ code: "42501" });
    await db.query("rollback");
  });
});
