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
  /**
   * Short instruction shown above the list and as a tooltip when the pointer
   * is over a product's name (or its row has keyboard focus).
   */
  hint?: string;
};

const HINT_ID = "product-table-hint";

export function ProductTable({
  products,
  hrefFor = "edit",
  emptyText = "Belum ada barang. Tambahkan barang baru atau jalankan skrip seed.",
  hint,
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
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
        <p>
          {shown.length} dari {products.length} barang
        </p>
        {hint && products.length > 0 && (
          <p id={HINT_ID} className="flex items-center gap-1.5" data-testid="product-hint">
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="8" cy="8" r="6.5" />
              <path d="M8 7.25v4M8 4.75v.01" strokeLinecap="round" />
            </svg>
            {hint}
          </p>
        )}
      </div>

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
                describedBy={hint ? HINT_ID : undefined}
              >
                <div className="group/name relative flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 font-medium">
                    {p.code}
                    {!p.is_active && <InactiveBadge />}
                  </span>
                  <span className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                    {p.name}
                    {p.model_type ? ` · ${p.model_type}` : ""}
                  </span>
                  {hint && (
                    // Same words as the hint above the list, so screen readers get
                    // them once (via aria-describedby) and this copy stays hidden.
                    // Hidden on phone widths: there is no hover, the hint covers it.
                    <span
                      aria-hidden="true"
                      data-testid="product-tooltip"
                      className="pointer-events-none invisible absolute hidden sm:block left-full top-1/2 z-10 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover/name:visible group-hover/name:opacity-100 group-focus-visible/row:visible group-focus-visible/row:opacity-100 motion-reduce:transition-none dark:bg-zinc-100 dark:text-zinc-900"
                    >
                      {hint}
                    </span>
                  )}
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

function RowLink({
  href,
  describedBy,
  children,
}: {
  href: string | null;
  describedBy?: string;
  children: React.ReactNode;
}) {
  const className = "flex items-center justify-between gap-3 px-3 py-3";
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link
      href={href}
      aria-describedby={describedBy}
      className={`group/row ${className} hover:bg-zinc-50 dark:hover:bg-zinc-900`}
    >
      {children}
    </Link>
  );
}
