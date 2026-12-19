import Link from "next/link";
import { secondaryButtonClass } from "@/components/styles";

export default function AppNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-10">
      <h1 className="text-2xl font-semibold">Data tidak ditemukan</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Transaksi atau barang yang Anda buka tidak ada. Mungkin tautannya salah atau barangnya sudah dihapus.
      </p>
      <Link href="/" className={secondaryButtonClass}>
        Ke halaman stok
      </Link>
    </main>
  );
}
