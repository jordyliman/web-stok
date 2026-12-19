import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InactiveBadge, StockValue } from "@/components/badges";
import { secondaryButtonClass } from "@/components/styles";
import { DeletedBadge, TrxTypeBadge } from "@/components/trx-type-badge";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateId } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { getProduct, getProductStock, getStockCard } from "@/lib/products/queries";
import { uuidSchema } from "@/lib/products/schema";

export const metadata: Metadata = { title: "Kartu stok | Stok Furnitur Napolly" };

export default function StockCardPage({ params, searchParams }: PageProps<"/barang/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
      <Link href="/" className="text-sm text-zinc-600 underline underline-offset-2 dark:text-zinc-400">
        ← Sisa stok
      </Link>
      <Suspense fallback={<p className="text-zinc-600">Memuat kartu stok...</p>}>
        <StockCard params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function StockCard({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await getCurrentUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const includeDeleted = query.dihapus === "1";
  const [product, stock, rows] = await Promise.all([
    getProduct(id),
    getProductStock(id),
    getStockCard(id, includeDeleted),
  ]);
  if (!product) notFound();

  const totalIn = rows.reduce((s, r) => s + (r.deleted_at ? 0 : r.qty_in), 0);
  const totalOut = rows.reduce((s, r) => s + (r.deleted_at ? 0 : r.qty_out), 0);

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
          Kartu stok {product.code}
          {!product.is_active && <InactiveBadge />}
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          {product.name}
          {product.model_type ? ` · ${product.model_type}` : ""}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        <div className="flex flex-col rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Stok saat ini</dt>
          <dd className="text-xl" data-testid="card-stock">
            <StockValue stock={stock} />
          </dd>
        </div>
        <div className="flex flex-col rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Total masuk</dt>
          <dd className="text-xl font-semibold tabular-nums">{formatNumber(totalIn)}</dd>
        </div>
        <div className="flex flex-col rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800">
          <dt className="text-xs text-zinc-500">Total keluar</dt>
          <dd className="text-xl font-semibold tabular-nums">{formatNumber(totalOut)}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={includeDeleted ? `/barang/${id}` : `/barang/${id}?dihapus=1`}
          className="flex min-h-12 items-center text-sm font-medium underline underline-offset-2"
        >
          {includeDeleted ? "Sembunyikan transaksi yang dihapus" : "Tampilkan transaksi yang dihapus"}
        </Link>
        <Link href={`/barang/${id}/ubah`} className={secondaryButtonClass}>
          Ubah barang
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">Belum ada transaksi untuk barang ini.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm" data-testid="stock-card">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-3 py-2 font-medium">Tanggal</th>
                <th className="px-3 py-2 font-medium">Keterangan</th>
                <th className="px-3 py-2 text-right font-medium">Masuk</th>
                <th className="px-3 py-2 text-right font-medium">Keluar</th>
                <th className="px-3 py-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {rows.map((r) => (
                <tr key={r.item_id} className={r.deleted_at ? "text-zinc-400 line-through decoration-zinc-400" : ""}>
                  <td className="whitespace-nowrap px-3 py-2 align-top">
                    <Link href={`/transaksi/${r.transaction_id}`} className="underline underline-offset-2">
                      {formatDateId(r.trx_date)}
                    </Link>
                  </td>
                  <td className="px-3 py-2 align-top">
                    <span className="flex flex-wrap items-center gap-1 no-underline">
                      <TrxTypeBadge type={r.type} />
                      {r.deleted_at && <DeletedBadge />}
                    </span>
                    {r.party_name && <span className="block">{r.party_name}</span>}
                  </td>
                  <td className="px-3 py-2 text-right align-top tabular-nums">{r.qty_in ? formatNumber(r.qty_in) : ""}</td>
                  <td className="px-3 py-2 text-right align-top tabular-nums">{r.qty_out ? formatNumber(r.qty_out) : ""}</td>
                  <td className="px-3 py-2 text-right align-top font-semibold tabular-nums">
                    {r.balance === null ? "–" : formatNumber(r.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-zinc-500">
        Urutan: tanggal, lalu stok awal dan masuk sebelum keluar pada tanggal yang sama. Saldo adalah stok setelah baris
        itu. Transaksi yang dihapus tidak dihitung.
      </p>
    </>
  );
}
