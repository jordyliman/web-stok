/** Error codes raised by the database write functions (see migrations). */
export const DB_ERROR = {
  stockNegative: "SK001",
  invalidInput: "SK002",
  notFound: "SK003",
  notSignedIn: "42501",
} as const;

/**
 * Message to show the user for an error from supabase.rpc / from().
 * The database functions already write their messages in Indonesian for
 * SK001 to SK003; anything else gets a generic message (and is logged).
 */
export function dbErrorMessage(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "Terjadi kesalahan. Coba lagi.";
  if (isNetworkError(error)) {
    return "Tidak bisa terhubung ke database. Periksa koneksi internet lalu coba lagi.";
  }
  switch (error.code) {
    case DB_ERROR.stockNegative:
    case DB_ERROR.invalidInput:
    case DB_ERROR.notFound:
      return error.message || "Data tidak valid.";
    case DB_ERROR.notSignedIn:
    case "PGRST301":
      return "Sesi login sudah habis. Silakan login lagi.";
  }
  console.error("Unexpected database error", error);
  return "Terjadi kesalahan saat menyimpan. Coba lagi.";
}

/** supabase-js reports an unreachable server as an error whose message comes from fetch. */
function isNetworkError(error: { code?: string; message?: string }): boolean {
  return !error.code && /fetch failed|failed to fetch|network|ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(error.message ?? "");
}
