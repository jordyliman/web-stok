/** Turn a Supabase Auth error into a message for the user, in Indonesian. */
export function loginErrorMessage(error: { code?: string; name?: string; status?: number }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Email atau password salah.";
    case "email_not_confirmed":
      return "Email belum dikonfirmasi. Hubungi pemilik aplikasi.";
    case "user_banned":
      return "Akun ini dinonaktifkan. Hubungi pemilik aplikasi.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.";
  }
  if (error.name === "AuthRetryableFetchError" || error.status === 0) {
    return "Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.";
  }
  return "Login gagal. Coba lagi.";
}
