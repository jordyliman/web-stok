"use client";

import { callAction } from "@/lib/action-call";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  errorBoxClass,
  fieldErrorClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/styles";
import { formatNumber, formatRupiah } from "@/lib/format";
import { useResetOnHide } from "@/lib/hooks/use-reset-on-hide";
import { digitsOnly, groupDigits } from "@/lib/money-input";
import { PARTY_LABEL, TRX_TYPE_LABEL, TRX_TYPES } from "@/lib/transactions/labels";
import {
  emptyItem,
  transactionSchema,
  type TransactionFormInput,
  type TransactionFormOutput,
} from "@/lib/transactions/schema";
import type { ProductWithStock } from "@/lib/types";
import type { SaveTransactionResult } from "./actions";

type Props = {
  /** Products that can be picked: active ones, plus any already on the transaction being edited. */
  products: ProductWithStock[];
  defaultValues: TransactionFormInput;
  onSave: (values: TransactionFormInput) => Promise<SaveTransactionResult>;
  cancelHref: string;
  submitLabel?: string;
  /**
   * Edit only: what the saved version of this transaction adds to (+) or
   * takes from (-) each product's current stock. It is taken back out of the
   * "available" figure, which then means: stock without this transaction.
   */
  ownEffect?: Record<string, number>;
};

export function TransactionForm({
  products,
  defaultValues,
  onSave,
  cancelHref,
  submitLabel = "Simpan transaksi",
  ownEffect = {},
}: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<TransactionFormInput, unknown, TransactionFormOutput>({
    resolver: zodResolver(transactionSchema),
    defaultValues,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const type = useWatch({ control, name: "type" });
  const items = useWatch({ control, name: "items" });

  useResetOnHide(() => {
    reset(defaultValues);
    setServerError(null);
  });

  const byId = new Map(products.map((p) => [p.product_id, p]));
  const available = (productId: string) => {
    const product = byId.get(productId);
    return product ? product.stock - (ownEffect[productId] ?? 0) : 0;
  };
  // For keluar, a quantity above the available stock is always rejected by
  // the database (the end balance would go negative), so stop it here.
  // The database still checks every date (backdating, edits).
  const overStock =
    type === "keluar"
      ? items.map((item) => {
          const qty = Number(item.qty);
          return item.product_id && /^\d+$/.test(item.qty.trim()) && qty > available(item.product_id);
        })
      : items.map(() => false);
  const total = items.reduce((sum, item) => {
    const qty = /^\d+$/.test(item.qty.trim()) ? Number(item.qty) : 0;
    const price = /^\d+$/.test(item.unit_price.trim()) ? Number(item.unit_price) : 0;
    return sum + qty * price;
  }, 0);
  const partyLabel = PARTY_LABEL[type];

  const onSubmit = handleSubmit(() => {
    if (overStock.some(Boolean)) return;
    setServerError(null);
    // Send the raw form strings: the Server Action validates them again.
    const raw = getValues();
    startTransition(async () => {
      const result = await callAction(() => onSave(raw));
      if (result?.error) setServerError(result.error);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Jenis transaksi</legend>
        <div className="grid grid-cols-3 gap-2">
          {TRX_TYPES.map((t) => (
            <label
              key={t}
              className={`flex h-12 cursor-pointer items-center justify-center rounded-lg border text-base font-medium ${
                type === t
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                  : "border-zinc-300 dark:border-zinc-700"
              }`}
            >
              <input type="radio" value={t} className="sr-only" {...register("type")} />
              {TRX_TYPE_LABEL[t]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="trx_date" className="text-sm font-medium">
            Tanggal
          </label>
          <input id="trx_date" type="date" className={inputClass} {...register("trx_date")} />
          {errors.trx_date && <p className={fieldErrorClass}>{errors.trx_date.message}</p>}
        </div>
        {partyLabel && (
          <div className="flex flex-col gap-1">
            <label htmlFor="party_name" className="text-sm font-medium">
              {partyLabel} <span className="font-normal text-zinc-500">(opsional)</span>
            </label>
            <input id="party_name" autoComplete="off" className={inputClass} {...register("party_name")} />
            {errors.party_name && <p className={fieldErrorClass}>{errors.party_name.message}</p>}
          </div>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Barang</legend>
        {fields.map((field, index) => {
          const item = items[index];
          const itemErrors = errors.items?.[index];
          const chosenElsewhere = new Set(items.filter((_, i) => i !== index).map((i) => i.product_id));
          return (
            <div
              key={field.id}
              className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
              data-testid="item-row"
            >
              <div className="flex flex-col gap-1">
                <label htmlFor={`items.${index}.product_id`} className="text-sm font-medium">
                  Barang {fields.length > 1 ? index + 1 : ""}
                </label>
                <select
                  id={`items.${index}.product_id`}
                  className={inputClass}
                  {...register(`items.${index}.product_id`)}
                >
                  <option value="">Pilih barang</option>
                  {products.map((p) => (
                    <option key={p.product_id} value={p.product_id} disabled={chosenElsewhere.has(p.product_id)}>
                      {p.code} · {p.name}
                      {p.model_type ? ` · ${p.model_type}` : ""}
                    </option>
                  ))}
                </select>
                {itemErrors?.product_id && <p className={fieldErrorClass}>{itemErrors.product_id.message}</p>}
                {type === "keluar" && item?.product_id && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="stock-now">
                    Stok saat ini: <strong>{formatNumber(available(item.product_id))}</strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`items.${index}.qty`} className="text-sm font-medium">
                    Jumlah
                  </label>
                  <input
                    id={`items.${index}.qty`}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    className={inputClass}
                    {...register(`items.${index}.qty`)}
                  />
                  {itemErrors?.qty && <p className={fieldErrorClass}>{itemErrors.qty.message}</p>}
                  {!itemErrors?.qty && overStock[index] && (
                    <p className={fieldErrorClass}>
                      Melebihi stok saat ini ({formatNumber(available(item.product_id))}).
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`items.${index}.unit_price`} className="text-sm font-medium">
                    Harga satuan (Rp)
                  </label>
                  <Controller
                    control={control}
                    name={`items.${index}.unit_price`}
                    render={({ field: price }) => (
                      // Shows 1.500.000 while the form keeps plain digits (1500000).
                      <input
                        id={`items.${index}.unit_price`}
                        ref={price.ref}
                        name={price.name}
                        value={groupDigits(price.value)}
                        onChange={(e) => price.onChange(digitsOnly(e.target.value))}
                        onBlur={price.onBlur}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="0"
                        className={inputClass}
                      />
                    )}
                  />
                  {itemErrors?.unit_price && <p className={fieldErrorClass}>{itemErrors.unit_price.message}</p>}
                </div>
              </div>

              {fields.length > 1 && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="self-start text-sm font-medium text-red-700 underline underline-offset-2 dark:text-red-400"
                >
                  Hapus baris ini
                </button>
              )}
            </div>
          );
        })}
        {errors.items?.root?.message && <p className={fieldErrorClass}>{errors.items.root.message}</p>}
        {errors.items?.message && <p className={fieldErrorClass}>{errors.items.message}</p>}
        <button
          type="button"
          onClick={() => append(emptyItem(), { shouldFocus: true })}
          disabled={fields.length >= products.length}
          className={secondaryButtonClass}
        >
          + Tambah barang
        </button>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="text-sm font-medium">
          Catatan <span className="font-normal text-zinc-500">(opsional)</span>
        </label>
        <textarea
          id="note"
          rows={2}
          className={`${inputClass} h-auto py-2`}
          {...register("note")}
        />
        {errors.note && <p className={fieldErrorClass}>{errors.note.message}</p>}
      </div>

      <p className="flex justify-between text-base">
        <span>Total nilai</span>
        <strong className="tabular-nums" data-testid="total">
          {formatRupiah(total)}
        </strong>
      </p>

      {serverError && (
        <p role="alert" className={errorBoxClass}>
          {serverError}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? "Menyimpan..." : submitLabel}
        </button>
        <Link href={cancelHref} className={secondaryButtonClass}>
          Batal
        </Link>
      </div>
    </form>
  );
}
