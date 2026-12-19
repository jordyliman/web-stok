/** Message when a Server Action call itself fails (offline, server restarted). */
export const CONNECTION_ERROR = "Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.";

/**
 * Call a Server Action from a client component and turn a failed request
 * into an `{ error }` result, so the form shows a message instead of
 * failing silently. A redirect from the action is not an error here.
 */
export async function callAction<T extends { error: string } | undefined>(run: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await run();
  } catch (error) {
    // Next.js signals redirect()/notFound() with special errors carrying a digest; let them through.
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error(error);
    return { error: CONNECTION_ERROR };
  }
}
