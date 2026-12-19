"use client";

import Link from "next/link";
import { useState } from "react";
import { InactiveBadge, StockValue } from "@/components/badges";
import { inputClass } from "@/components/styles";
import { filterProducts } from "@/lib/products/search";
import type { ProductWithStock } from "@/lib/types";

type Props = {
  products: ProductWithStock[];
  /** Where a row leads; null renders plain rows. */
  hrefFor?: "edit" | "card" | null;
  emptyText?: string;
};

export function ProductTable({
  products,
  hrefFor = "edit",
  emptyText = "Belum ada barang. Tambahkan barang baru atau jalankan skrip seed.",
}: Props) {
  const [query, setQuery] = useState("");
  const shown = filterProducts(products, query);

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Cari kode, nama, atau tipe model"
        aria-label="Cari barang"
        className={inputClass}
      />
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {shown.length} dari {products.length} barang
      </p>

      {products.length === 0 ? (
        <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">
          {emptyText}
        </p>
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-zinc-600 dark:text-zinc-400">Tidak ada barang yang cocok.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {shown.map((p) => (
            <li key={p.product_id} data-testid="product-row">
              <RowLink
                href={
                  hrefFor === "edit"
                    ? `/barang/${p.product_id}/ubah`
                    : hrefFor === "card"
                      ? `/barang/${p.product_id}`
                      : null
                }
              >
                <div className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 font-medium">
                    {p.code}
                    {!p.is_active && <InactiveBadge />}
                  </span>
                  <span className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                    {p.name}
                    {p.model_type ? ` · ${p.model_type}` : ""}
                  </span>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <span className="text-xs text-zinc-500">Stok</span>
                  <StockValue stock={p.stock} />
                </div>
              </RowLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RowLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  const className = "flex items-center justify-between gap-3 px-3 py-3";
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={`${className} hover:bg-zinc-50 dark:hover:bg-zinc-900`}>
      {children}
    </Link>
  );
}
