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
