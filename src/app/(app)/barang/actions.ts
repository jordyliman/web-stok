"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { dbErrorMessage } from "@/lib/db-errors";
import { revalidateAppData } from "@/lib/revalidate";
import { productSchema, uuidSchema, type ProductInput } from "@/lib/products/schema";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | undefined;

export async function saveProduct(id: string | null, input: ProductInput): Promise<ActionResult> {
  await getCurrentUser();
  if (id !== null && !uuidSchema.safeParse(id).success) return { error: "Barang tidak ditemukan." };
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data barang tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_product", {
    p_code: parsed.data.code,
    p_name: parsed.data.name,
    p_model_type: parsed.data.model_type || null,
    p_is_active: parsed.data.is_active,
    p_id: id,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateAppData();
  redirect("/barang");
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  await getCurrentUser();
  if (!uuidSchema.safeParse(id).success) return { error: "Barang tidak ditemukan." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_product", { p_id: id });
  if (error) return { error: dbErrorMessage(error) };
  revalidateAppData();
  redirect("/barang");
}
