"use server";

import { redirect } from "next/navigation";
import { loginErrorMessage } from "@/lib/auth/messages";
import { safeNextPath } from "@/lib/auth/redirect";
import { loginSchema } from "@/lib/auth/schema";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string } | undefined;

export async function login(input: {
  email: string;
  password: string;
  next?: string | null;
}): Promise<LoginState> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: loginErrorMessage(error) };
  }

  // redirect() throws, so it stays outside any try/catch.
  redirect(safeNextPath(input.next));
}
