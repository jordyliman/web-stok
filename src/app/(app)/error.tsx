"use client";

import Link from "next/link";
import { useEffect } from "react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/styles";

// Shown inside the app layout (header stays) when a page fails to load,
// for example when the database cannot be reached.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold">Halaman gagal dimuat</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Data tidak bisa dibaca saat ini. Biasanya karena koneksi internet terputus atau server sedang sibuk. Data
        Anda tidak berubah.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => retry()} className={primaryButtonClass}>
          Coba lagi
        </button>
        <Link href="/" className={secondaryButtonClass}>
          Ke halaman stok
        </Link>
      </div>
      {digest && <p className="text-xs text-zinc-500">Kode kesalahan: {digest}</p>}
    </main>
  );
}
