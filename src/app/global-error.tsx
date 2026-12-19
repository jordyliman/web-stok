"use client";

// Last-resort error page when even the root layout fails. It renders its own
// document, without the app's stylesheet, so it uses inline styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: "Arial, Helvetica, sans-serif", padding: "2.5rem 1rem", maxWidth: "36rem", margin: "0 auto" }}>
        <title>Terjadi kesalahan | Stok Furnitur Napolly</title>
        <h1 style={{ fontSize: "1.5rem" }}>Terjadi kesalahan</h1>
        <p>Aplikasi tidak bisa dimuat saat ini. Data Anda tidak berubah.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ height: "3rem", padding: "0 1.25rem", fontSize: "1rem", borderRadius: "0.5rem", cursor: "pointer" }}
        >
          Coba lagi
        </button>
      </body>
    </html>
  );
}
