import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Product, ProductWithStock } from "@/lib/types";

export async function listProductsWithStock(): Promise<ProductWithStock[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stock_current")
    .select("product_id, code, name, model_type, is_active, stock")
    .order("code");
  if (error) throw new Error(`Gagal membaca daftar barang: ${error.message}`);
  return (data ?? []).map((row) => ({ ...row, stock: Number(row.stock) }));
}

export async function getProduct(id: string): Promise<Product | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, code, name, model_type, is_active, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Gagal membaca barang: ${error.message}`);
  return data;
}

/** True when any transaction line (deleted transactions included) uses the product. */
export async function productHasTransactions(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("transaction_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);
  if (error) throw new Error(`Gagal memeriksa transaksi barang: ${error.message}`);
  return (count ?? 0) > 0;
}
