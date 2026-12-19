import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { DeletedBadge, TrxTypeBadge } from "@/components/trx-type-badge";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateId } from "@/lib/dates";
import { formatNumber, formatRupiah } from "@/lib/format";
import { listProductsWithStock } from "@/lib/products/queries";
import { parseTransactionFilters, type TransactionFilters } from "@/lib/transactions/filters";
import { PARTY_LABEL, TRX_TYPE_LABEL, TRX_TYPES } from "@/lib/transactions/labels";
import { LIST_LIMIT, listTransactions } from "@/lib/transactions/queries";
import type { ProductWithStock, TransactionListRow } from "@/lib/types";

export const metadata: Metadata = { title: "Transaksi | Stok Furnitur Napolly" };

export default function TransactionsPage({ searchParams }: PageProps<"/transaksi">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Transaksi</h1>
        <Link href="/transaksi/baru" className={primaryButtonClass}>
          Catat transaksi
        </Link>
      </div>
      <Suspense fallback={<p className="text-zinc-600">Memuat transaksi...</p>}>
        <Transactions searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Transactions({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await getCurrentUser();
  const params = await searchParams;
  const filters = parseTransactionFilters(params);
  const [rows, products] = await Promise.all([listTransactions(filters), listProductsWithStock()]);
  const saved = typeof params.disimpan === "string" ? params.disimpan : null;
  const active = Boolean(filters.from || filters.to || filters.type || filters.productId || filters.includeDeleted);

  return (
    <>
      {saved && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Transaksi tersimpan.
        </p>
      )}
      <FilterForm filters={filters} products={products} active={active} />
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {rows.length} transaksi
        {rows.length >= LIST_LIMIT ? ` (hanya ${LIST_LIMIT} terbaru; persempit filter untuk melihat yang lebih lama)` : ""}
      </p>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">
          {active ? "Tidak ada transaksi yang cocok dengan filter." : "Belum ada transaksi."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <TransactionCard key={row.id} row={row} highlight={row.id === saved} />
          ))}
        </ul>
      )}
    </>
  );
}

function FilterForm({
  filters,
  products,
  active,
}: {
  filters: TransactionFilters;
  products: ProductWithStock[];
  active: boolean;
}) {
  return (
    <details open={active} className="rounded-lg border border-zinc-200 dark:border-zinc-800">
      <summary className="flex min-h-12 cursor-pointer items-center px-3 font-medium">
        Filter{active ? " (aktif)" : ""}
      </summary>
      <form method="get" className="flex flex-col gap-3 px-3 pb-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Dari tanggal
            <input type="date" name="dari" defaultValue={filters.from ?? ""} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Sampai tanggal
            <input type="date" name="sampai" defaultValue={filters.to ?? ""} className={inputClass} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Jenis
          <select name="jenis" defaultValue={filters.type ?? ""} className={inputClass}>
            <option value="">Semua jenis</option>
            {TRX_TYPES.map((t) => (
              <option key={t} value={t}>
                {TRX_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Barang
          <select name="barang" defaultValue={filters.productId ?? ""} className={inputClass}>
            <option value="">Semua barang</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.code} · {p.name}
                {p.model_type ? ` · ${p.model_type}` : ""}
                {p.is_active ? "" : " (nonaktif)"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name="dihapus" value="1" defaultChecked={filters.includeDeleted} className="h-5 w-5" />
          Tampilkan transaksi yang dihapus
        </label>
        <div className="flex gap-3">
          <button type="submit" className={primaryButtonClass}>
            Terapkan
          </button>
          <Link href="/transaksi" className={secondaryButtonClass}>
            Reset
          </Link>
        </div>
      </form>
    </details>
  );
}

function TransactionCard({ row, highlight }: { row: TransactionListRow; highlight: boolean }) {
  const partyLabel = PARTY_LABEL[row.type];
  return (
    <li
      data-testid="trx-card"
      className={`flex flex-col gap-2 rounded-lg border p-3 ${
        highlight ? "border-emerald-400 dark:border-emerald-700" : "border-zinc-200 dark:border-zinc-800"
      } ${row.deleted_at ? "opacity-70" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/transaksi/${row.id}`} className="font-medium underline-offset-2 hover:underline">
          {formatDateId(row.trx_date)}
        </Link>
        <TrxTypeBadge type={row.type} />
        {row.deleted_at && <DeletedBadge />}
      </div>
      {partyLabel && row.party_name && (
        <p className="text-sm">
          <span className="text-zinc-500">{partyLabel}:</span> {row.party_name}
        </p>
      )}
      <ul className="text-sm">
        {row.items.map((item) => (
          <li key={item.product_id} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">
              {item.code} · {item.name}
              {item.model_type ? ` · ${item.model_type}` : ""}
            </span>
            <span className="shrink-0 tabular-nums">
              {formatNumber(item.qty)} × {formatRupiah(item.unit_price)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between border-t border-zinc-100 pt-2 text-sm dark:border-zinc-800">
        <span className="text-zinc-500">
          {formatNumber(row.total_qty)} unit
          {row.created_by_name ? ` · dicatat ${row.created_by_name}` : ""}
        </span>
        <span className="font-medium tabular-nums">{formatRupiah(row.total_value)}</span>
      </div>
      {row.note && <p className="text-sm text-zinc-600 dark:text-zinc-400">{row.note}</p>}
      <Link href={`/transaksi/${row.id}`} className="self-start text-sm font-medium underline underline-offset-2">
        Lihat detail
      </Link>
    </li>
  );
}
