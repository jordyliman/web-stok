import { formatDateId } from "@/lib/dates";
import { formatNumber, formatRupiah } from "@/lib/format";
import { TRX_TYPE_LABEL } from "@/lib/transactions/labels";
import type { TrxType } from "@/lib/types";

// Shapes written by transaction_snapshot() and product_snapshot() in the database.
export type TransactionSnapshot = {
  type: TrxType;
  trx_date: string;
  party_name: string | null;
  note: string | null;
  deleted_at: string | null;
  items: { product_id: string; code: string; name: string; qty: number; unit_price: number }[];
};

export type ProductSnapshot = {
  code: string;
  name: string;
  model_type: string | null;
  is_active: boolean;
};

export type AuditAction = "create" | "update" | "delete";

export const ACTION_LABEL: Record<AuditAction, string> = {
  create: "Dibuat",
  update: "Diubah",
  delete: "Dihapus",
};

const text = (value: string | null | undefined) => (value && value.trim() ? `"${value}"` : "(kosong)");

function itemLine(item: TransactionSnapshot["items"][number]) {
  return `${item.code} × ${formatNumber(item.qty)} @ ${formatRupiah(item.unit_price)}`;
}

/** Human-readable lines (Indonesian) for one audit entry of a transaction. */
export function describeTransactionChange(
  action: AuditAction,
  before: TransactionSnapshot | null,
  after: TransactionSnapshot | null,
): string[] {
  if (action === "create" && after) {
    return [
      `${TRX_TYPE_LABEL[after.type]}, ${formatDateId(after.trx_date)}`,
      ...after.items.map(itemLine),
    ];
  }
  if (action === "delete") {
    return ["Transaksi dihapus. Tidak lagi dihitung di stok."];
  }
  if (!before || !after) return [];

  const lines: string[] = [];
  if (before.type !== after.type) {
    lines.push(`Jenis: ${TRX_TYPE_LABEL[before.type]} → ${TRX_TYPE_LABEL[after.type]}`);
  }
  if (before.trx_date !== after.trx_date) {
    lines.push(`Tanggal: ${formatDateId(before.trx_date)} → ${formatDateId(after.trx_date)}`);
  }
  if ((before.party_name ?? "") !== (after.party_name ?? "")) {
    lines.push(`Supplier/pembeli: ${text(before.party_name)} → ${text(after.party_name)}`);
  }
  if ((before.note ?? "") !== (after.note ?? "")) {
    lines.push(`Catatan: ${text(before.note)} → ${text(after.note)}`);
  }

  const old = new Map(before.items.map((i) => [i.product_id, i]));
  const now = new Map(after.items.map((i) => [i.product_id, i]));
  for (const item of before.items) {
    if (!now.has(item.product_id)) lines.push(`Barang dihapus: ${itemLine(item)}`);
  }
  for (const item of after.items) {
    const prev = old.get(item.product_id);
    if (!prev) {
      lines.push(`Barang ditambah: ${itemLine(item)}`);
      continue;
    }
    if (prev.qty !== item.qty) {
      lines.push(`${item.code} jumlah: ${formatNumber(prev.qty)} → ${formatNumber(item.qty)}`);
    }
    if (prev.unit_price !== item.unit_price) {
      lines.push(`${item.code} harga: ${formatRupiah(prev.unit_price)} → ${formatRupiah(item.unit_price)}`);
    }
  }
  return lines.length > 0 ? lines : ["Disimpan tanpa perubahan isi."];
}

/** Human-readable lines (Indonesian) for one audit entry of a product. */
export function describeProductChange(
  action: AuditAction,
  before: ProductSnapshot | null,
  after: ProductSnapshot | null,
): string[] {
  if (action === "create" && after) {
    return [[after.code, after.name, after.model_type].filter(Boolean).join(" · ")];
  }
  if (action === "delete" && before) {
    return [`Barang ${before.code} dihapus.`];
  }
  if (!before || !after) return [];

  const lines: string[] = [];
  if (before.code !== after.code) lines.push(`Kode: ${before.code} → ${after.code}`);
  if (before.name !== after.name) lines.push(`Nama: ${text(before.name)} → ${text(after.name)}`);
  if ((before.model_type ?? "") !== (after.model_type ?? "")) {
    lines.push(`Tipe model: ${text(before.model_type)} → ${text(after.model_type)}`);
  }
  if (before.is_active !== after.is_active) {
    lines.push(`Status: ${before.is_active ? "Aktif" : "Nonaktif"} → ${after.is_active ? "Aktif" : "Nonaktif"}`);
  }
  return lines.length > 0 ? lines : ["Disimpan tanpa perubahan isi."];
}
