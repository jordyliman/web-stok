import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { TransactionDetail, TransactionListRow } from "@/lib/types";
import type { TransactionFilters } from "./filters";

export const LIST_LIMIT = 200;

export async function listTransactions(filters: TransactionFilters): Promise<TransactionListRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_transactions", {
    p_from: filters.from,
    p_to: filters.to,
    p_type: filters.type,
    p_product_id: filters.productId,
    p_include_deleted: filters.includeDeleted,
    p_limit: LIST_LIMIT,
  });
  if (error) throw new Error(`Gagal membaca transaksi: ${error.message}`);
  return ((data ?? []) as TransactionListRow[]).map((row) => ({
    ...row,
    total_qty: Number(row.total_qty),
    total_value: Number(row.total_value),
  }));
}

export async function getTransaction(id: string): Promise<TransactionDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_transaction", { p_id: id });
  if (error) throw new Error(`Gagal membaca transaksi: ${error.message}`);
  const row = (data as TransactionDetail[] | null)?.[0];
  if (!row) return null;
  return { ...row, total_qty: Number(row.total_qty), total_value: Number(row.total_value) };
}
