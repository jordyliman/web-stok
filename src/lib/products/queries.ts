import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Product, ProductWithStock, StockCardRow } from "@/lib/types";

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

export async function getStockCard(productId: string, includeDeleted: boolean): Promise<StockCardRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("stock_card", {
    p_product_id: productId,
    p_include_deleted: includeDeleted,
  });
  if (error) throw new Error(`Gagal membaca kartu stok: ${error.message}`);
  return ((data ?? []) as StockCardRow[]).map((r) => ({
    ...r,
    unit_price: Number(r.unit_price),
    balance: r.balance === null ? null : Number(r.balance),
  }));
}

export async function getProductStock(productId: string): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stock_current")
    .select("stock")
    .eq("product_id", productId)
    .maybeSingle();
  if (error) throw new Error(`Gagal membaca stok: ${error.message}`);
  return Number(data?.stock ?? 0);
}
