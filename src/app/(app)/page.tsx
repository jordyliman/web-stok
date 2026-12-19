import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductTable } from "@/components/product-table";
import { primaryButtonClass } from "@/components/styles";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatNumber } from "@/lib/format";
import { listProductsWithStock } from "@/lib/products/queries";

export const metadata: Metadata = { title: "Sisa stok | Stok Furnitur Napolly" };

export default function StockPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Sisa stok</h1>
        <Link href="/transaksi/baru" className={primaryButtonClass}>
          Catat transaksi
        </Link>
      </div>
      <Suspense fallback={<p className="text-zinc-600">Memuat stok...</p>}>
        <Stock />
      </Suspense>
    </main>
  );
}

async function Stock() {
  await getCurrentUser();
  const products = await listProductsWithStock();
  const active = products.filter((p) => p.is_active);
  const units = products.reduce((sum, p) => sum + p.stock, 0);
  const empty = active.filter((p) => p.stock === 0).length;

  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Total unit" value={formatNumber(units)} />
        <Stat label="Barang aktif" value={formatNumber(active.length)} />
        <Stat label="Stok habis" value={formatNumber(empty)} warn={empty > 0} />
      </dl>
      <ProductTable
        products={products}
        hrefFor="card"
        emptyText="Belum ada barang. Tambahkan barang di menu Barang."
        hint="Klik Nama Barang untuk menampilkan kartu stok"
      />
    </>
  );
}

function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex flex-col rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${warn ? "text-amber-700 dark:text-amber-400" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
