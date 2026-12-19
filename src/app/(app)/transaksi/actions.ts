"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { dbErrorMessage } from "@/lib/db-errors";
import { revalidateAppData } from "@/lib/revalidate";
import { createClient } from "@/lib/supabase/server";
import { transactionSchema, type TransactionFormInput } from "@/lib/transactions/schema";

export type SaveTransactionResult = { error: string } | undefined;

export async function createTransaction(input: TransactionFormInput): Promise<SaveTransactionResult> {
  await getCurrentUser();
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid." };
  const value = parsed.data;

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_transaction", {
    p_type: value.type,
    p_trx_date: value.trx_date,
    p_items: value.items,
    p_party_name: value.type === "stok_awal" ? null : value.party_name || null,
    p_note: value.note || null,
    p_id: null,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateAppData();
  redirect(`/transaksi?disimpan=${encodeURIComponent(String(id))}`);
}
