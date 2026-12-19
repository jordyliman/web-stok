"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { dbErrorMessage } from "@/lib/db-errors";
import { revalidateAppData } from "@/lib/revalidate";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/products/schema";
import { transactionSchema, type TransactionFormInput } from "@/lib/transactions/schema";

export type SaveTransactionResult = { error: string } | undefined;

export async function createTransaction(input: TransactionFormInput): Promise<SaveTransactionResult> {
  return save(null, input);
}

export async function updateTransaction(id: string, input: TransactionFormInput): Promise<SaveTransactionResult> {
  if (!uuidSchema.safeParse(id).success) return { error: "Transaksi tidak ditemukan." };
  return save(id, input);
}

async function save(id: string | null, input: TransactionFormInput): Promise<SaveTransactionResult> {
  await getCurrentUser();
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid." };
  const value = parsed.data;

  const supabase = await createClient();
  const { data: savedId, error } = await supabase.rpc("save_transaction", {
    p_type: value.type,
    p_trx_date: value.trx_date,
    p_items: value.items,
    p_party_name: value.type === "stok_awal" ? null : value.party_name || null,
    p_note: value.note || null,
    p_id: id,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateAppData();
  redirect(`/transaksi/${encodeURIComponent(String(savedId))}?disimpan=1`);
}

export async function deleteTransaction(id: string): Promise<SaveTransactionResult> {
  await getCurrentUser();
  if (!uuidSchema.safeParse(id).success) return { error: "Transaksi tidak ditemukan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_transaction", { p_id: id });
  if (error) return { error: dbErrorMessage(error) };
  revalidateAppData();
  redirect(`/transaksi/${encodeURIComponent(id)}?dihapus=1`);
}
