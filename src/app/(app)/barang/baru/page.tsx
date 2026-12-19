import type { Metadata } from "next";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Tambah barang | Stok Furnitur Napolly" };

export default function NewProductPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Tambah barang</h1>
      <ProductForm
        productId={null}
        defaultValues={{ code: "", name: "", model_type: "", is_active: true }}
        canDelete={false}
      />
    </main>
  );
}
