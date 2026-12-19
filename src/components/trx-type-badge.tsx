import { TRX_TYPE_BADGE_CLASS, TRX_TYPE_LABEL } from "@/lib/transactions/labels";
import type { TrxType } from "@/lib/types";

export function TrxTypeBadge({ type }: { type: TrxType }) {
  return (
    <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium ${TRX_TYPE_BADGE_CLASS[type]}`}>
      {TRX_TYPE_LABEL[type]}
    </span>
  );
}

export function DeletedBadge() {
  return (
    <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-950 dark:text-red-300">
      Dihapus
    </span>
  );
}
