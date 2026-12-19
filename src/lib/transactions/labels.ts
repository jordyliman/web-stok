import type { TrxType } from "@/lib/types";

export const TRX_TYPES: TrxType[] = ["masuk", "keluar", "stok_awal"];

export const TRX_TYPE_LABEL: Record<TrxType, string> = {
  stok_awal: "Stok awal",
  masuk: "Masuk",
  keluar: "Keluar",
};

/** Label of the party field, or null when the type has no party (stok awal). */
export const PARTY_LABEL: Record<TrxType, string | null> = {
  masuk: "Supplier",
  keluar: "Pembeli",
  stok_awal: null,
};

export const TRX_TYPE_BADGE_CLASS: Record<TrxType, string> = {
  masuk: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  keluar: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  stok_awal: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
};
