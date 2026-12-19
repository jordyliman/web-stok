import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { describeEntry } from "@/components/audit-history";
import { secondaryButtonClass } from "@/components/styles";
import { ACTION_LABEL } from "@/lib/audit/describe";
import { listAuditEntries } from "@/lib/audit/queries";
import { auditEntryTitle } from "@/lib/audit/title";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTimeId } from "@/lib/dates";
import type { AuditEntry } from "@/lib/types";

export const metadata: Metadata = { title: "Log perubahan | Stok Furnitur Napolly" };

const PAGE_SIZE = 50;
const ENTITY_FILTERS = [
  { value: "", label: "Semua", entity: null },
  { value: "transaksi", label: "Transaksi", entity: "transaction" },
  { value: "barang", label: "Barang", entity: "product" },
] as const;

export default function AuditLogPage({ searchParams }: PageProps<"/log">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Log perubahan</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Semua perubahan transaksi dan barang, terbaru di atas. Log ini tidak bisa diubah atau dihapus.
        </p>
      </div>
      <Suspense fallback={<p className="text-zinc-600">Memuat log...</p>}>
        <AuditLog searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AuditLog({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await getCurrentUser();
  const query = await searchParams;
  const filter = ENTITY_FILTERS.find((f) => f.value === query.jenis) ?? ENTITY_FILTERS[0];
  const before = typeof query.sebelum === "string" && /^\d+$/.test(query.sebelum) ? Number(query.sebelum) : null;

  // One extra row tells whether an older page exists.
  const rows = await listAuditEntries({ entity: filter.entity, beforeId: before, limit: PAGE_SIZE + 1 });
  const entries = rows.slice(0, PAGE_SIZE);
  const hasOlder = rows.length > PAGE_SIZE;
  const href = (params: Record<string, string | number | null>) => {
    const search = new URLSearchParams();
    if (filter.value) search.set("jenis", filter.value);
    for (const [k, v] of Object.entries(params)) if (v !== null) search.set(k, String(v));
    const s = search.toString();
    return s ? `/log?${s}` : "/log";
  };

  return (
    <>
      <nav aria-label="Filter log" className="flex gap-2">
        {ENTITY_FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/log?jenis=${f.value}` : "/log"}
            aria-current={f.value === filter.value ? "page" : undefined}
            className={`flex h-10 items-center rounded-lg px-3 text-sm font-medium ${
              f.value === filter.value
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                : "border border-zinc-300 dark:border-zinc-700"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
        <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">Belum ada perubahan.</p>
      ) : (
        <ol className="flex flex-col gap-3" data-testid="audit-log">
          {entries.map((entry) => (
            <LogEntry key={entry.id} entry={entry} />
          ))}
        </ol>
      )}

      <div className="flex gap-3">
        {before !== null && (
          <Link href={href({})} className={secondaryButtonClass}>
            Terbaru
          </Link>
        )}
        {hasOlder && (
          <Link href={href({ sebelum: entries.at(-1)!.id })} className={secondaryButtonClass}>
            Lihat yang lebih lama
          </Link>
        )}
      </div>
    </>
  );
}

function LogEntry({ entry }: { entry: AuditEntry }) {
  const { title, href } = auditEntryTitle(entry);
  return (
    <li className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold">{ACTION_LABEL[entry.action]}</span>
        {href ? (
          <Link href={href} className="font-medium underline underline-offset-2">
            {title}
          </Link>
        ) : (
          <span className="font-medium">{title}</span>
        )}
      </p>
      <p className="text-zinc-500">
        {formatDateTimeId(entry.changed_at)} · {entry.changed_by_name ?? "Pengguna"}
      </p>
      <ul className="mt-1 list-disc pl-5 text-zinc-700 dark:text-zinc-300">
        {describeEntry(entry).map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </li>
  );
}
