/**
 * Public Supabase settings. Both values are safe to expose to the browser:
 * the anon key only grants what Row Level Security allows.
 * Never read SUPABASE_SERVICE_ROLE_KEY here or anywhere in client code.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum diisi. Salin .env.example ke .env.local.",
    );
  }
  return { url, anonKey };
}
