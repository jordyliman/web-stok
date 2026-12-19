import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditHistory } from "@/components/audit-history";
import { InactiveBadge } from "@/components/badges";
import { primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { DeletedBadge, TrxTypeBadge } from "@/components/trx-type-badge";
import { listAuditEntries } from "@/lib/audit/queries";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateId, formatDateTimeId } from "@/lib/dates";
import { formatNumber, formatRupiah } from "@/lib/format";
import { uuidSchema } from "@/lib/products/schema";
import { PARTY_LABEL, TRX_TYPE_LABEL } from "@/lib/transactions/labels";
import { getTransaction } from "@/lib/transactions/queries";
import { DeleteTransactionButton } from "./delete-button";

export const metadata: Metadata = { title: "Detail transaksi | Stok Furnitur Napolly" };

export default function TransactionPage({ params, searchParams }: PageProps<"/transaksi/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      <Link href="/transaksi" className="text-sm text-zinc-600 underline underline-offset-2 dark:text-zinc-400">
        ← Semua transaksi
      </Link>
      <Suspense fallback={<p className="text-zinc-600">Memuat transaksi...</p>}>
        <Transaction params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Transaction({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await getCurrentUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [trx, history] = await Promise.all([
    getTransaction(id),
    listAuditEntries({ entity: "transaction", entityId: id, limit: 100 }),
  ]);
  if (!trx) notFound();

  const partyLabel = PARTY_LABEL[trx.type];
  const label = `${TRX_TYPE_LABEL[trx.type]} ${formatDateId(trx.trx_date)}`;

  return (
    <>
      {query.disimpan === "1" && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Transaksi tersimpan.
        </p>
      )}
      {query.dihapus === "1" && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Transaksi dihapus. Stok sudah dihitung ulang tanpa transaksi ini.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">{formatDateId(trx.trx_date)}</h1>
        <TrxTypeBadge type={trx.type} />
        {trx.deleted_at && <DeletedBadge />}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {partyLabel && (
          <>
            <dt className="text-zinc-500">{partyLabel}</dt>
            <dd>{trx.party_name ?? "-"}</dd>
          </>
        )}
        <dt className="text-zinc-500">Dicatat</dt>
        <dd>
          {formatDateTimeId(trx.created_at)} oleh {trx.created_by_name ?? "Pengguna"}
        </dd>
        {trx.updated_at && (
          <>
            <dt className="text-zinc-500">Terakhir diubah</dt>
            <dd>{formatDateTimeId(trx.updated_at)}</dd>
          </>
        )}
        {trx.deleted_at && (
          <>
            <dt className="text-zinc-500">Dihapus</dt>
            <dd>
              {formatDateTimeId(trx.deleted_at)} oleh {trx.deleted_by_name ?? "Pengguna"}
            </dd>
          </>
        )}
        {trx.note && (
          <>
            <dt className="text-zinc-500">Catatan</dt>
            <dd className="whitespace-pre-line">{trx.note}</dd>
          </>
        )}
      </dl>

      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
        {trx.items.map((item) => (
          <li key={item.product_id} className="flex items-center justify-between gap-3 px-3 py-2">
            <Link href={`/barang/${item.product_id}`} className="min-w-0">
              <span className="flex items-center gap-2 font-medium">
                {item.code}
                {!item.is_active && <InactiveBadge />}
              </span>
              <span className="block truncate text-zinc-600 dark:text-zinc-400">
                {item.name}
                {item.model_type ? ` · ${item.model_type}` : ""}
              </span>
            </Link>
            <span className="shrink-0 text-right tabular-nums">
              {formatNumber(item.qty)} × {formatRupiah(item.unit_price)}
              <span className="block font-medium">{formatRupiah(item.qty * item.unit_price)}</span>
            </span>
          </li>
        ))}
        <li className="flex justify-between px-3 py-2 font-medium">
          <span>{formatNumber(trx.total_qty)} unit</span>
          <span className="tabular-nums">{formatRupiah(trx.total_value)}</span>
        </li>
      </ul>

      {!trx.deleted_at && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={`/transaksi/${trx.id}/ubah`} className={primaryButtonClass}>
            Ubah transaksi
          </Link>
          <DeleteTransactionButton id={trx.id} label={label} />
        </div>
      )}
      {trx.deleted_at && (
        <Link href="/transaksi/baru" className={secondaryButtonClass}>
          Catat transaksi baru
        </Link>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Riwayat perubahan</h2>
        <AuditHistory entries={history} />
      </section>
    </>
  );
}
