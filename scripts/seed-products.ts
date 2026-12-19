/**
 * Import the Napolly product list from a CSV file (columns code, name,
 * model_type) through the save_product database function.
 *
 * It signs in as a normal user (the owner), so every product lands in the
 * audit log under that person and no service_role key is needed.
 * Safe to run again: existing codes are updated only when name or type
 * changed, and nothing is deactivated or deleted.
 *
 *   npm run seed:products -- --dry-run
 *   npm run seed:products
 *   npm run seed:products -- path/to/other.csv
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
 * SEED_EMAIL and SEED_PASSWORD (from .env.local or the shell).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { parseProductCsv } from "../src/lib/products/csv";
import { planSeed, type ExistingProduct } from "../src/lib/products/seed-plan";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Variabel ${name} belum diisi. Lihat .env.example.`);
    process.exit(1);
  }
  return value;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const file = args.find((a) => !a.startsWith("--")) ?? "supabase/seed/products.csv";

  const { rows, errors } = parseProductCsv(readFileSync(path.resolve(file), "utf8"));
  if (errors.length > 0) {
    console.error(`File ${file} punya ${errors.length} masalah, tidak ada yang diimpor:`);
    errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
  console.log(`${rows.length} barang dibaca dari ${file}.`);

  const supabase = createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    { auth: { persistSession: false } },
  );
  const { error: loginError } = await supabase.auth.signInWithPassword({
    email: requireEnv("SEED_EMAIL"),
    password: requireEnv("SEED_PASSWORD"),
  });
  if (loginError) {
    console.error(`Login gagal: ${loginError.message}`);
    process.exit(1);
  }

  const { data: existing, error: readError } = await supabase
    .from("products")
    .select("id, code, name, model_type, is_active");
  if (readError) {
    console.error(`Gagal membaca barang: ${readError.message}`);
    process.exit(1);
  }

  const plan = planSeed(rows, (existing ?? []) as ExistingProduct[]);
  console.log(
    `Rencana: ${plan.create.length} baru, ${plan.update.length} diperbarui, ${plan.unchanged.length} tidak berubah.`,
  );
  plan.create.forEach((r) => console.log(`  + ${r.code}  ${r.name}  ${r.model_type ?? ""}`));
  plan.update.forEach((u) =>
    console.log(`  ~ ${u.to.code}  ${u.from.name} / ${u.from.model_type ?? ""}  ->  ${u.to.name} / ${u.to.model_type ?? ""}`),
  );

  if (dryRun) {
    console.log("Mode --dry-run: tidak ada yang disimpan.");
    return;
  }

  let failed = 0;
  const save = async (row: (typeof rows)[number], id: string | null, isActive: boolean) => {
    const { error } = await supabase.rpc("save_product", {
      p_code: row.code,
      p_name: row.name,
      p_model_type: row.model_type,
      p_is_active: isActive,
      p_id: id,
    });
    if (error) {
      failed++;
      console.error(`  ! ${row.code}: ${error.message}`);
    }
  };
  for (const row of plan.create) await save(row, null, true);
  for (const u of plan.update) await save(u.to, u.id, u.is_active);

  await supabase.auth.signOut();
  if (failed > 0) {
    console.error(`${failed} barang gagal disimpan.`);
    process.exit(1);
  }
  console.log("Selesai.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
