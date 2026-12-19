import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asUser, connect, createUser, deleteTransaction, saveProduct, saveTransaction } from "./helpers";

let db: Client;
let owner: string;
let staff: string;

beforeAll(async () => {
  db = await connect();
  owner = await createUser(db, "Pemilik Detail");
  staff = await createUser(db, "Karyawan Detail");
});

afterAll(async () => {
  await db.end();
});

describe("get_transaction", () => {
  it("returns a deleted transaction with who created and who deleted it", async () => {
    const p = await saveProduct(db, owner);
    const id = await saveTransaction(db, owner, {
      type: "masuk",
      date: "2026-09-01",
      party: "CV Kayu",
      items: [{ product_id: p.id, qty: 3, unit_price: 500000 }],
    });
    await deleteTransaction(db, staff, id);

    const row = await asUser(db, owner, async (c) => {
      const { rows } = await c.query("select * from public.get_transaction($1)", [id]);
      return rows[0];
    });
    expect(row.party_name).toBe("CV Kayu");
    expect(row.created_by_name).toBe("Pemilik Detail");
    expect(row.deleted_by_name).toBe("Karyawan Detail");
    expect(row.deleted_at).not.toBeNull();
    expect(Number(row.total_value)).toBe(1500000);
    expect(row.items).toEqual([
      expect.objectContaining({ product_id: p.id, code: p.code, qty: 3, unit_price: 500000, is_active: true }),
    ]);
  });

  it("returns nothing for an unknown id", async () => {
    const rows = await asUser(db, owner, async (c) =>
      (await c.query("select * from public.get_transaction(gen_random_uuid())")).rows,
    );
    expect(rows).toEqual([]);
  });
});

describe("audit_entries", () => {
  it("lists one transaction's history newest first, with names, and pages with p_before_id", async () => {
    const p = await saveProduct(db, owner);
    const id = await saveTransaction(db, owner, {
      type: "stok_awal",
      date: "2026-09-01",
      items: [{ product_id: p.id, qty: 5 }],
    });
    await saveTransaction(db, staff, {
      id,
      type: "stok_awal",
      date: "2026-09-02",
      items: [{ product_id: p.id, qty: 6 }],
    });
    await deleteTransaction(db, owner, id);

    const entries = await asUser(db, owner, async (c) =>
      (await c.query("select * from public.audit_entries('transaction', $1)", [id])).rows,
    );
    expect(entries.map((e) => e.action)).toEqual(["delete", "update", "create"]);
    expect(entries.map((e) => e.changed_by_name)).toEqual(["Pemilik Detail", "Karyawan Detail", "Pemilik Detail"]);
    expect(entries[1].before.trx_date).toBe("2026-09-01");
    expect(entries[1].after.trx_date).toBe("2026-09-02");
    expect(entries[1].after.items[0].qty).toBe(6);

    const older = await asUser(db, owner, async (c) =>
      (await c.query("select action from public.audit_entries('transaction', $1, $2, 1)", [id, entries[1].id])).rows,
    );
    expect(older).toEqual([{ action: "create" }]);

    // Without filters it lists every entity, the product's creation included.
    const all = await asUser(db, owner, async (c) =>
      (await c.query("select entity, entity_id from public.audit_entries(p_limit => 500)")).rows,
    );
    expect(all).toContainEqual({ entity: "product", entity_id: p.id });
  });

  it("cannot be called by anon", async () => {
    for (const sql of ["select * from public.audit_entries()", "select * from public.get_transaction(gen_random_uuid())"]) {
      await db.query("begin");
      await db.query("set local role anon");
      await expect(db.query(sql)).rejects.toMatchObject({ code: "42501" });
      await db.query("rollback");
    }
  });
});
