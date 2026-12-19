import type { Metadata } from "next";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { todayInJakarta } from "@/lib/dates";
import { listProductsWithStock } from "@/lib/products/queries";
import { emptyItem } from "@/lib/transactions/schema";
import { createTransaction } from "../actions";
import { TransactionForm } from "../transaction-form";

export const metadata: Metadata = { title: "Transaksi baru | Stok Furnitur Napolly" };

export default function NewTransactionPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Transaksi baru</h1>
      <Suspense fallback={<p className="text-zinc-600">Memuat form...</p>}>
        <NewTransaction />
      </Suspense>
    </main>
  );
}

async function NewTransaction() {
  await getCurrentUser();
  const products = (await listProductsWithStock()).filter((p) => p.is_active);
  if (products.length === 0) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        Belum ada barang aktif. Tambahkan barang dulu di menu Barang.
      </p>
    );
  }
  return (
    <TransactionForm
      products={products}
      defaultValues={{
        type: "masuk",
        trx_date: todayInJakarta(),
        party_name: "",
        note: "",
        items: [emptyItem()],
      }}
      onSave={createTransaction}
      cancelHref="/transaksi"
    />
  );
}
