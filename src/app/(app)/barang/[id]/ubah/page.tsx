import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getProduct, productHasTransactions } from "@/lib/products/queries";
import { uuidSchema } from "@/lib/products/schema";
import { ProductForm } from "../../product-form";

export const metadata: Metadata = { title: "Ubah barang | Stok Furnitur Napolly" };

export default function EditProductPage({ params }: PageProps<"/barang/[id]/ubah">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold">Ubah barang</h1>
      <Suspense fallback={<p className="text-zinc-600">Memuat barang...</p>}>
        <EditProduct params={params} />
      </Suspense>
    </main>
  );
}

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await getCurrentUser();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const [product, hasTransactions] = await Promise.all([getProduct(id), productHasTransactions(id)]);
  if (!product) notFound();

  return (
    <>
      <Link href={`/barang/${product.id}`} className="text-sm font-medium underline underline-offset-2">
        Lihat kartu stok {product.code}
      </Link>
      <ProductForm
      // Remount when the saved data changes, so the form never shows stale values.
      key={JSON.stringify([product.code, product.name, product.model_type, product.is_active])}
      productId={product.id}
      defaultValues={{
        code: product.code,
        name: product.name,
        model_type: product.model_type ?? "",
        is_active: product.is_active,
      }}
        canDelete={!hasTransactions}
      />
    </>
  );
}
