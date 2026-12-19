import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asUser,
  beginAsUser,
  connect,
  createUser,
  deleteTransaction,
  saveProduct,
  saveTransaction,
  saveTransactionSql,
  stockCard,
  stockOf,
} from "./helpers";

let db: Client;
let user: string;

beforeAll(async () => {
  db = await connect();
  user = await createUser(db);
});

afterAll(async () => {
  await db.end();
});

// Section 9 of the handoff, tests 1 to 8.
describe("aturan stok", () => {
  it("1. menolak barang keluar yang melebihi stok", async () => {
    const p = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 5 }],
    });

    await expect(
      saveTransaction(db, user, {
        type: "keluar",
        date: "2026-12-02",
        items: [{ product_id: p.id, qty: 6 }],
      }),
    ).rejects.toMatchObject({
      code: "SK001",
      message: `Stok ${p.code} pada 2 Des 2026 akan menjadi -1. Transaksi ditolak.`,
    });

    expect(await stockOf(db, p.id)).toBe(5);
  });

  it("2. menolak hapus transaksi masuk yang stoknya sudah terpakai", async () => {
    const p = await saveProduct(db, user);
    const masuk = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 10 }],
    });
    await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-05",
      items: [{ product_id: p.id, qty: 8 }],
    });

    await expect(deleteTransaction(db, user, masuk)).rejects.toMatchObject({
      code: "SK001",
      message: `Stok ${p.code} pada 5 Des 2026 akan menjadi -8. Transaksi ditolak.`,
    });

    const { rows } = await db.query(
      "select deleted_at from public.transactions where id = $1",
      [masuk],
    );
    expect(rows[0].deleted_at).toBeNull();
    expect(await stockOf(db, p.id)).toBe(2);
  });

  it("3. menolak edit tanggal yang membuat saldo negatif", async () => {
    const p = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 10 }],
    });
    const keluar = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-05",
      items: [{ product_id: p.id, qty: 8 }],
    });

    // Backdating the sale to before the goods arrived.
    await expect(
      saveTransaction(db, user, {
        id: keluar,
        type: "keluar",
        date: "2026-11-30",
        items: [{ product_id: p.id, qty: 8 }],
      }),
    ).rejects.toMatchObject({
      code: "SK001",
      message: `Stok ${p.code} pada 30 Nov 2026 akan menjadi -8. Transaksi ditolak.`,
    });

    // Moving the receipt after the sale is rejected the same way.
    const masuk2 = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-02",
      items: [{ product_id: p.id, qty: 1 }],
    });
    await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-03",
      items: [{ product_id: p.id, qty: 3 }],
    });
    await expect(
      saveTransaction(db, user, {
        id: masuk2,
        type: "masuk",
        date: "2026-12-06",
        items: [{ product_id: p.id, qty: 1 }],
      }),
    ).rejects.toMatchObject({ code: "SK001" });

    const { rows } = await db.query(
      "select trx_date::text from public.transactions where id = $1",
      [keluar],
    );
    expect(rows[0].trx_date).toBe("2026-12-05");

    // A backdate that keeps every balance >= 0 is allowed.
    await saveTransaction(db, user, {
      id: keluar,
      type: "keluar",
      date: "2026-12-04",
      items: [{ product_id: p.id, qty: 8 }],
    });
    expect(await stockOf(db, p.id)).toBe(0);
  });

  it("4. edit yang mengganti barang dan jumlah: stok kedua barang benar", async () => {
    const a = await saveProduct(db, user);
    const b = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "stok_awal",
      date: "2026-12-01",
      items: [
        { product_id: a.id, qty: 10 },
        { product_id: b.id, qty: 10 },
      ],
    });
    const keluar = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-02",
      items: [{ product_id: a.id, qty: 4, unit_price: 1500000 }],
    });
    expect(await stockOf(db, a.id)).toBe(6);
    expect(await stockOf(db, b.id)).toBe(10);

    await saveTransaction(db, user, {
      id: keluar,
      type: "keluar",
      date: "2026-12-02",
      items: [{ product_id: b.id, qty: 7, unit_price: 1500000 }],
    });

    expect(await stockOf(db, a.id)).toBe(10);
    expect(await stockOf(db, b.id)).toBe(3);

    // Changing only the quantity.
    await saveTransaction(db, user, {
      id: keluar,
      type: "keluar",
      date: "2026-12-02",
      items: [{ product_id: b.id, qty: 2 }],
    });
    expect(await stockOf(db, b.id)).toBe(8);
  });

  it("5. masuk dan keluar dengan jumlah sama pada tanggal sama lolos", async () => {
    const p = await saveProduct(db, user);
    // The sale is recorded first, but masuk still counts first on that date.
    await expect(
      saveTransaction(db, user, {
        type: "keluar",
        date: "2026-12-10",
        items: [{ product_id: p.id, qty: 3 }],
      }),
    ).rejects.toMatchObject({ code: "SK001" });

    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-10",
      items: [{ product_id: p.id, qty: 3 }],
    });
    const keluar = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-10",
      items: [{ product_id: p.id, qty: 3 }],
    });
    expect(keluar).toBeTruthy();
    expect(await stockOf(db, p.id)).toBe(0);

    // Recorded in the opposite order on the same date also passes.
    const q = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "stok_awal",
      date: "2026-12-01",
      items: [{ product_id: q.id, qty: 1 }],
    });
    await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-10",
      items: [{ product_id: q.id, qty: 1 }],
    });
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-10",
      items: [{ product_id: q.id, qty: 2 }],
    });
    await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-10",
      items: [{ product_id: q.id, qty: 2 }],
    });
    expect(await stockOf(db, q.id)).toBe(0);
    const card = await stockCard(db, q.id);
    expect(card.map((r) => r.balance)).toEqual([1, 3, 2, 0]);
  });

  it("6. soft delete: stok kembali, data tetap ada, audit log terisi", async () => {
    const p = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 10 }],
    });
    const keluar = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-12-03",
      party: "Bu Sari",
      items: [{ product_id: p.id, qty: 4, unit_price: 2000000 }],
    });
    expect(await stockOf(db, p.id)).toBe(6);

    await deleteTransaction(db, user, keluar);

    expect(await stockOf(db, p.id)).toBe(10);

    const trx = await db.query(
      "select deleted_at, deleted_by from public.transactions where id = $1",
      [keluar],
    );
    expect(trx.rows[0].deleted_at).not.toBeNull();
    expect(trx.rows[0].deleted_by).toBe(user);
    const items = await db.query(
      "select qty from public.transaction_items where transaction_id = $1",
      [keluar],
    );
    expect(items.rows).toEqual([{ qty: 4 }]);

    const log = await db.query(
      `select action, changed_by, before, after from public.audit_log
       where entity = 'transaction' and entity_id = $1 order by id`,
      [keluar],
    );
    expect(log.rows.map((r) => r.action)).toEqual(["create", "delete"]);
    const del = log.rows[1];
    expect(del.changed_by).toBe(user);
    expect(del.before.deleted_at).toBeNull();
    expect(del.after.deleted_at).not.toBeNull();
    expect(del.before.party_name).toBe("Bu Sari");
    expect(del.before.items).toEqual([
      { product_id: p.id, code: p.code, name: `Lemari ${p.code}`, qty: 4, unit_price: 2000000 },
    ]);

    // Hidden from the stock card by default, shown on request without a balance.
    expect(await stockCard(db, p.id)).toHaveLength(1);
    const withDeleted = await stockCard(db, p.id, true);
    expect(withDeleted).toHaveLength(2);
    expect(withDeleted[1].deleted_at).not.toBeNull();
    expect(withDeleted[1].balance).toBeNull();

    // Deleting twice and editing a deleted transaction are refused.
    await expect(deleteTransaction(db, user, keluar)).rejects.toMatchObject({ code: "SK002" });
    await expect(
      saveTransaction(db, user, {
        id: keluar,
        type: "keluar",
        date: "2026-12-03",
        items: [{ product_id: p.id, qty: 1 }],
      }),
    ).rejects.toMatchObject({ code: "SK002" });
  });

  it("7. dua penyimpanan bersamaan tidak bisa sama-sama lolos jika melebihi stok", async () => {
    const p = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 10 }],
    });

    const first = await connect();
    const second = await connect();
    try {
      await beginAsUser(first, user);
      await beginAsUser(second, user);

      // First save takes the product lock and holds it until commit.
      await saveTransactionSql(first, {
        type: "keluar",
        date: "2026-12-02",
        items: [{ product_id: p.id, qty: 6 }],
      });

      // Second save must wait for that lock.
      let secondSettled = false;
      const secondSave = saveTransactionSql(second, {
        type: "keluar",
        date: "2026-12-02",
        items: [{ product_id: p.id, qty: 6 }],
      }).then(
        (id) => {
          secondSettled = true;
          return { ok: true as const, id };
        },
        (error: { code?: string; message: string }) => {
          secondSettled = true;
          return { ok: false as const, error };
        },
      );

      await new Promise((r) => setTimeout(r, 300));
      expect(secondSettled).toBe(false);

      await first.query("commit");
      const outcome = await secondSave;
      await second.query("rollback");

      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.error.code).toBe("SK001");
        expect(outcome.error.message).toBe(
          `Stok ${p.code} pada 2 Des 2026 akan menjadi -2. Transaksi ditolak.`,
        );
      }
    } finally {
      await first.end();
      await second.end();
    }

    expect(await stockOf(db, p.id)).toBe(4);
  });

  it("8. stok di stock_current sama dengan saldo terakhir kartu stok", async () => {
    const a = await saveProduct(db, user);
    const b = await saveProduct(db, user);
    await saveTransaction(db, user, {
      type: "stok_awal",
      date: "2026-11-01",
      items: [
        { product_id: a.id, qty: 7 },
        { product_id: b.id, qty: 2 },
      ],
    });
    await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-11-15",
      items: [{ product_id: a.id, qty: 5 }],
    });
    const k1 = await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-11-20",
      items: [
        { product_id: a.id, qty: 3 },
        { product_id: b.id, qty: 2 },
      ],
    });
    await saveTransaction(db, user, {
      type: "keluar",
      date: "2026-11-25",
      items: [{ product_id: a.id, qty: 4 }],
    });
    await deleteTransaction(db, user, k1);

    for (const product of [a, b]) {
      const card = await stockCard(db, product.id);
      expect(await stockOf(db, product.id)).toBe(card.at(-1)!.balance);
    }
    expect(await stockOf(db, a.id)).toBe(8);
    expect(await stockOf(db, b.id)).toBe(2);

    // A product with no transactions shows 0.
    const c = await saveProduct(db, user);
    expect(await stockOf(db, c.id)).toBe(0);
    expect(await stockCard(db, c.id)).toEqual([]);
  });
});

describe("validasi input transaksi", () => {
  it("menolak transaksi tanpa barang, jumlah tidak valid, harga negatif, dan barang ganda", async () => {
    const p = await saveProduct(db, user);
    const base = { type: "stok_awal" as const, date: "2026-12-01" };

    await expect(saveTransaction(db, user, { ...base, items: [] })).rejects.toMatchObject({
      code: "SK002",
      message: "Transaksi harus berisi minimal 1 barang.",
    });
    for (const qty of [0, -1, 1.5]) {
      await expect(
        saveTransaction(db, user, { ...base, items: [{ product_id: p.id, qty }] }),
      ).rejects.toMatchObject({ code: "SK002", message: "Jumlah harus bilangan bulat lebih dari 0." });
    }
    await expect(
      saveTransaction(db, user, { ...base, items: [{ product_id: p.id, qty: 1, unit_price: -5 }] }),
    ).rejects.toMatchObject({ code: "SK002", message: "Harga harus bilangan bulat 0 atau lebih." });
    await expect(
      saveTransaction(db, user, {
        ...base,
        items: [
          { product_id: p.id, qty: 1 },
          { product_id: p.id, qty: 2 },
        ],
      }),
    ).rejects.toMatchObject({
      code: "SK002",
      message: "Barang yang sama tidak boleh muncul dua kali dalam satu transaksi.",
    });
    expect(await stockOf(db, p.id)).toBe(0);
  });

  it("menolak transaksi dari user yang belum login", async () => {
    const p = await saveProduct(db, user);
    await db.query("begin");
    await db.query("set local role authenticated");
    await expect(
      saveTransactionSql(db, {
        type: "masuk",
        date: "2026-12-01",
        items: [{ product_id: p.id, qty: 1 }],
      }),
    ).rejects.toMatchObject({ code: "42501", message: "Anda harus login." });
    await db.query("rollback");
  });
});

describe("master barang", () => {
  it("barang nonaktif tidak bisa dipakai di transaksi baru tetapi tetap di histori", async () => {
    const p = await saveProduct(db, user);
    const masuk = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 3 }],
    });
    await asUser(db, user, (c) =>
      c.query("select public.save_product($1, $2, $3, false, $4)", [
        p.code,
        `Lemari ${p.code}`,
        "Polibox",
        p.id,
      ]),
    );

    await expect(
      saveTransaction(db, user, {
        type: "keluar",
        date: "2026-12-02",
        items: [{ product_id: p.id, qty: 1 }],
      }),
    ).rejects.toMatchObject({
      code: "SK002",
      message: `Barang ${p.code} sudah nonaktif dan tidak bisa dipakai di transaksi.`,
    });

    // An existing transaction that already has it can still be edited.
    await saveTransaction(db, user, {
      id: masuk,
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: p.id, qty: 4 }],
    });
    expect(await stockOf(db, p.id)).toBe(4);
    expect(await stockCard(db, p.id)).toHaveLength(1);
  });

  it("barang yang punya transaksi tidak bisa dihapus; barang tanpa transaksi bisa", async () => {
    const used = await saveProduct(db, user);
    const trx = await saveTransaction(db, user, {
      type: "masuk",
      date: "2026-12-01",
      items: [{ product_id: used.id, qty: 1 }],
    });
    await deleteTransaction(db, user, trx);

    await expect(
      asUser(db, user, (c) => c.query("select public.delete_product($1)", [used.id])),
    ).rejects.toMatchObject({
      code: "SK002",
      message: `Barang ${used.code} sudah punya transaksi sehingga tidak bisa dihapus. Nonaktifkan saja.`,
    });

    const unused = await saveProduct(db, user);
    await asUser(db, user, (c) => c.query("select public.delete_product($1)", [unused.id]));
    const { rows } = await db.query("select 1 from public.products where id = $1", [unused.id]);
    expect(rows).toHaveLength(0);
    const log = await db.query(
      "select action from public.audit_log where entity = 'product' and entity_id = $1 order by id",
      [unused.id],
    );
    expect(log.rows.map((r) => r.action)).toEqual(["create", "delete"]);
  });

  it("kode barang unik tanpa membedakan huruf besar kecil", async () => {
    const p = await saveProduct(db, user);
    await expect(saveProduct(db, user, p.code.toLowerCase())).rejects.toMatchObject({
      code: "SK002",
      message: `Kode barang ${p.code.toLowerCase()} sudah dipakai barang lain.`,
    });
  });
});

describe("keamanan (RLS dan hak akses)", () => {
  it("user login bisa membaca tetapi tidak bisa menulis langsung ke tabel", async () => {
    const p = await saveProduct(db, user);
    await asUser(db, user, async (c) => {
      const { rows } = await c.query("select count(*) from public.stock_current where product_id = $1", [p.id]);
      expect(Number(rows[0].count)).toBe(1);
    });

    const attempts = [
      ["insert into public.products (code, name) values ('X', 'X')", []],
      [
        "insert into public.transactions (type, trx_date, created_by) values ('masuk', '2026-12-01', $1)",
        [user],
      ],
      ["update public.products set name = 'Y' where id = $1", [p.id]],
      ["delete from public.audit_log", []],
      ["update public.audit_log set action = 'create'", []],
      ["select public.assert_stock_non_negative(array[$1::uuid])", [p.id]],
    ] as const;
    for (const [sql, params] of attempts) {
      await expect(
        asUser(db, user, (c) => c.query(sql, [...params])),
      ).rejects.toMatchObject({ code: "42501" });
    }
  });

  it("anon tidak bisa membaca data atau memanggil fungsi tulis", async () => {
    await saveProduct(db, user);
    for (const sql of [
      "select * from public.products",
      "select * from public.stock_current",
      "select * from public.audit_log",
      "select public.delete_transaction(gen_random_uuid())",
    ]) {
      await db.query("begin");
      await db.query("set local role anon");
      await expect(db.query(sql)).rejects.toMatchObject({ code: "42501" });
      await db.query("rollback");
    }
  });

  it("user baru otomatis punya profil", async () => {
    const id = await createUser(db, "Karyawan Satu");
    const { rows } = await db.query("select display_name from public.profiles where id = $1", [id]);
    expect(rows[0].display_name).toBe("Karyawan Satu");
  });
});
