import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listProductsWithStock } from "@/lib/products/queries";
import { uuidSchema } from "@/lib/products/schema";
import { getTransaction } from "@/lib/transactions/queries";
import { updateTransaction } from "../../actions";
import { TransactionForm } from "../../transaction-form";

export const metadata: Metadata = { title: "Ubah transaksi | Stok Furnitur Napolly" };

export default function EditTransactionPage({ params }: PageProps<"/transaksi/[id]/ubah">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Ubah transaksi</h1>
      <Suspense fallback={<p className="text-zinc-600">Memuat transaksi...</p>}>
        <EditTransaction params={params} />
      </Suspense>
    </main>
  );
}

async function EditTransaction({ params }: { params: Promise<{ id: string }> }) {
  await getCurrentUser();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [trx, allProducts] = await Promise.all([getTransaction(id), listProductsWithStock()]);
  if (!trx) notFound();

  if (trx.deleted_at) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        Transaksi ini sudah dihapus dan tidak bisa diubah.{" "}
        <Link href={`/transaksi/${trx.id}`} className="underline">
          Lihat detail
        </Link>
      </p>
    );
  }

  // Active products, plus inactive ones already on this transaction (rule 7).
  const onTransaction = new Set(trx.items.map((i) => i.product_id));
  const products = allProducts.filter((p) => p.is_active || onTransaction.has(p.product_id));
  const sign = trx.type === "keluar" ? -1 : 1;
  const ownEffect = Object.fromEntries(trx.items.map((i) => [i.product_id, sign * i.qty]));

  return (
    <TransactionForm
      // Remount when the saved transaction changes, so the form never shows stale values.
      key={trx.updated_at ?? trx.created_at}
      products={products}
      ownEffect={ownEffect}
      defaultValues={{
        type: trx.type,
        trx_date: trx.trx_date,
        party_name: trx.party_name ?? "",
        note: trx.note ?? "",
        items: trx.items.map((i) => ({
          product_id: i.product_id,
          qty: String(i.qty),
          unit_price: i.unit_price ? String(i.unit_price) : "",
        })),
      }}
      onSave={updateTransaction.bind(null, trx.id)}
      cancelHref={`/transaksi/${trx.id}`}
      submitLabel="Simpan perubahan"
    />
  );
}
