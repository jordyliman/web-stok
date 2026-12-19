import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_PATH } from "./redirect";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string;
};

/**
 * The signed-in user, verified on the server. Redirects to /login when there
 * is no valid session. Call it in every Server Component and Server Action
 * that needs the user: the proxy check alone is not enough.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) {
    redirect(LOGIN_PATH);
  }

  const email = typeof claims.email === "string" ? claims.email : null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email,
    displayName: profile?.display_name ?? email?.split("@")[0] ?? "Pengguna",
  };
}
