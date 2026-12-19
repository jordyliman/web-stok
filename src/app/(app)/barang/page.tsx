import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { primaryButtonClass } from "@/components/styles";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listProductsWithStock } from "@/lib/products/queries";
import { ProductTable } from "@/components/product-table";

export const metadata: Metadata = { title: "Barang | Stok Furnitur Napolly" };

export default function ProductsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Barang</h1>
        <Link href="/barang/baru" className={primaryButtonClass}>
          Tambah barang
        </Link>
      </div>
      <Suspense fallback={<p className="text-zinc-600">Memuat daftar barang...</p>}>
        <ProductList />
      </Suspense>
    </main>
  );
}

async function ProductList() {
  await getCurrentUser();
  const products = await listProductsWithStock();
  return <ProductTable products={products} />;
}
