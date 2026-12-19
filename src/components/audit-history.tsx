import {
  ACTION_LABEL,
  describeProductChange,
  describeTransactionChange,
  type ProductSnapshot,
  type TransactionSnapshot,
} from "@/lib/audit/describe";
import { formatDateTimeId } from "@/lib/dates";
import type { AuditEntry } from "@/lib/types";

export function describeEntry(entry: AuditEntry): string[] {
  return entry.entity === "transaction"
    ? describeTransactionChange(
        entry.action,
        entry.before as TransactionSnapshot | null,
        entry.after as TransactionSnapshot | null,
      )
    : describeProductChange(entry.action, entry.before as ProductSnapshot | null, entry.after as ProductSnapshot | null);
}

/** Change history of one record, newest first. */
export function AuditHistory({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">Belum ada riwayat.</p>;
  }
  return (
    <ol className="flex flex-col gap-3" data-testid="history">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          <p className="font-medium">
            {ACTION_LABEL[entry.action]}
            <span className="font-normal text-zinc-500">
              {" "}
              · {formatDateTimeId(entry.changed_at)} · {entry.changed_by_name ?? "Pengguna"}
            </span>
          </p>
          <ul className="mt-1 list-disc pl-5 text-zinc-700 dark:text-zinc-300">
            {describeEntry(entry).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
