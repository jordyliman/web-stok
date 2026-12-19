export type TrxType = "stok_awal" | "masuk" | "keluar";

export type ProductWithStock = {
  product_id: string;
  code: string;
  name: string;
  model_type: string | null;
  is_active: boolean;
  stock: number;
};

export type Product = {
  id: string;
  code: string;
  name: string;
  model_type: string | null;
  is_active: boolean;
  created_at: string;
};

export type TransactionListItem = {
  product_id: string;
  code: string;
  name: string;
  model_type: string | null;
  qty: number;
  unit_price: number;
};

export type TransactionListRow = {
  id: string;
  type: TrxType;
  trx_date: string;
  party_name: string | null;
  note: string | null;
  created_at: string;
  created_by_name: string | null;
  updated_at: string | null;
  deleted_at: string | null;
  total_qty: number;
  total_value: number;
  items: TransactionListItem[];
};

export type TransactionDetail = Omit<TransactionListRow, "items"> & {
  deleted_by_name: string | null;
  items: (TransactionListItem & { is_active: boolean })[];
};

export type AuditEntry = {
  id: number;
  entity: "transaction" | "product";
  entity_id: string;
  action: "create" | "update" | "delete";
  changed_at: string;
  changed_by_name: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
};
