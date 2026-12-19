import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { inject } from "vitest";

export type TrxType = "stok_awal" | "masuk" | "keluar";
export type Item = { product_id: string; qty: number; unit_price?: number };

/** A connection as the postgres superuser, used to arrange and inspect data. */
export async function connect() {
  const client = new Client({ connectionString: inject("databaseUrl") });
  await client.connect();
  return client;
}

export async function createUser(db: Client, displayName = "Pemilik") {
  const id = randomUUID();
  await db.query(
    "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)",
    [id, `${id}@contoh.test`, { display_name: displayName }],
  );
  return id;
}

/**
 * Run fn inside a database transaction as a signed-in user, the way
 * PostgREST does: role authenticated plus the JWT claims. Commits on
 * success, rolls back and rethrows on error.
 */
export async function asUser<T>(
  db: Client,
  userId: string,
  fn: (db: Client) => Promise<T>,
): Promise<T> {
  await beginAsUser(db, userId);
  try {
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

export async function beginAsUser(db: Client, userId: string) {
  await db.query("begin");
  await db.query("set local role authenticated");
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: userId, role: "authenticated" }),
  ]);
}

let codeCounter = 0;
/** A unique product code so tests never share products. */
export function uniqueCode(prefix = "LMR") {
  codeCounter += 1;
  return `${prefix}-${codeCounter}-${randomUUID().slice(0, 6)}`;
}

export async function saveProduct(db: Client, userId: string, code = uniqueCode()) {
  return asUser(db, userId, async (c) => {
    const { rows } = await c.query("select public.save_product($1, $2, $3) as id", [
      code,
      `Lemari ${code}`,
      "Polibox",
    ]);
    return { id: rows[0].id as string, code };
  });
}

export function saveTransactionSql(db: Client, args: {
  type: TrxType;
  date: string;
  items: Item[];
  id?: string;
  party?: string;
}) {
  return db
    .query(
      "select public.save_transaction($1::public.trx_type, $2::date, $3::jsonb, $4, null, $5) as id",
      [args.type, args.date, JSON.stringify(args.items), args.party ?? null, args.id ?? null],
    )
    .then((r) => r.rows[0].id as string);
}

export function saveTransaction(
  db: Client,
  userId: string,
  args: Parameters<typeof saveTransactionSql>[1],
) {
  return asUser(db, userId, (c) => saveTransactionSql(c, args));
}

export function deleteTransaction(db: Client, userId: string, id: string) {
  return asUser(db, userId, (c) =>
    c.query("select public.delete_transaction($1)", [id]).then(() => undefined),
  );
}

export async function stockOf(db: Client, productId: string) {
  const { rows } = await db.query(
    "select stock from public.stock_current where product_id = $1",
    [productId],
  );
  return Number(rows[0].stock);
}

export async function stockCard(db: Client, productId: string, includeDeleted = false) {
  const { rows } = await db.query(
    "select * from public.stock_card($1, $2)",
    [productId, includeDeleted],
  );
  return rows.map((r) => ({
    ...r,
    balance: r.balance === null ? null : Number(r.balance),
  }));
}
