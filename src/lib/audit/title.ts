import { formatDateId } from "@/lib/dates";
import { TRX_TYPE_LABEL } from "@/lib/transactions/labels";
import type { AuditEntry } from "@/lib/types";
import type { ProductSnapshot, TransactionSnapshot } from "./describe";

/** Short name of the record an audit entry is about, and where to open it. */
export function auditEntryTitle(entry: AuditEntry): { title: string; href: string | null } {
  if (entry.entity === "transaction") {
    const snap = (entry.after ?? entry.before) as TransactionSnapshot | null;
    return {
      title: snap ? `Transaksi ${TRX_TYPE_LABEL[snap.type]} ${formatDateId(snap.trx_date)}` : "Transaksi",
      href: `/transaksi/${entry.entity_id}`,
    };
  }
  const snap = (entry.after ?? entry.before) as ProductSnapshot | null;
  return {
    title: snap ? `Barang ${snap.code}` : "Barang",
    // A deleted product has no page any more.
    href: entry.action === "delete" ? null : `/barang/${entry.entity_id}`,
  };
}
