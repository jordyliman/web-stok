import { isIsoDate } from "@/lib/dates";
import type { TrxType } from "@/lib/types";
import { TRX_TYPES } from "./labels";

export type TransactionFilters = {
  from: string | null;
  to: string | null;
  type: TrxType | null;
  productId: string | null;
  includeDeleted: boolean;
};

type SearchParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Read the list filters from the URL (?dari=&sampai=&jenis=&barang=&dihapus=1), ignoring bad values. */
export function parseTransactionFilters(params: SearchParams): TransactionFilters {
  const from = first(params.dari);
  const to = first(params.sampai);
  const type = first(params.jenis);
  const productId = first(params.barang);
  return {
    from: isIsoDate(from) ? from : null,
    to: isIsoDate(to) ? to : null,
    type: (TRX_TYPES as string[]).includes(type) ? (type as TrxType) : null,
    productId: UUID.test(productId) ? productId : null,
    includeDeleted: first(params.dihapus) === "1",
  };
}
