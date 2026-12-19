"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import {
  dangerButtonClass,
  errorBoxClass,
  fieldErrorClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/styles";
import { productSchema, type ProductInput } from "@/lib/products/schema";
import { deleteProduct, saveProduct } from "./actions";

type Props = {
  productId: string | null;
  defaultValues: ProductInput;
  /** Only products without any transaction can be deleted (rule 7). */
  canDelete: boolean;
};

export function ProductForm({ productId, defaultValues, canDelete }: Props) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductInput>({ resolver: zodResolver(productSchema), defaultValues });

  // Next.js keeps visited pages alive (hidden) instead of unmounting them.
  // Drop unsaved input and messages when this page is hidden, so coming back
  // never shows an old draft. Fresh server data remounts the form via `key`.
  const initialValues = useRef(defaultValues);
  useLayoutEffect(() => {
    const values = initialValues.current;
    return () => {
      reset(values);
      setServerError(null);
    };
  }, [reset]);

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await saveProduct(productId, values);
      if (result?.error) setServerError(result.error);
    });
  });

  const onDelete = () => {
    if (!productId) return;
    if (!window.confirm(`Hapus barang ${defaultValues.code}? Tindakan ini tidak bisa dibatalkan.`)) return;
    setServerError(null);
    startTransition(async () => {
      const result = await deleteProduct(productId);
      if (result?.error) setServerError(result.error);
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field label="Kode barang" id="code" error={errors.code?.message}>
        <input
          id="code"
          autoCapitalize="characters"
          autoComplete="off"
          className={inputClass}
          aria-invalid={errors.code ? true : undefined}
          {...register("code")}
        />
      </Field>
      <Field label="Nama barang" id="name" error={errors.name?.message}>
        <input
          id="name"
          autoComplete="off"
          className={inputClass}
          aria-invalid={errors.name ? true : undefined}
          {...register("name")}
        />
      </Field>
      <Field label="Tipe model" id="model_type" error={errors.model_type?.message} hint="Boleh dikosongkan.">
        <input id="model_type" autoComplete="off" className={inputClass} {...register("model_type")} />
      </Field>

      {productId && (
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" className="h-5 w-5" {...register("is_active")} />
          <span>
            Aktif
            <span className="block text-sm text-zinc-600 dark:text-zinc-400">
              Barang nonaktif tidak muncul di pilihan transaksi baru, tetapi tetap ada di histori.
            </span>
          </span>
        </label>
      )}

      {serverError && (
        <p role="alert" className={errorBoxClass}>
          {serverError}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
        <Link href="/barang" className={secondaryButtonClass}>
          Batal
        </Link>
        {productId && canDelete && (
          <button type="button" onClick={onDelete} disabled={pending} className={`${dangerButtonClass} sm:ml-auto`}>
            Hapus barang
          </button>
        )}
      </div>
      {productId && !canDelete && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Barang ini sudah punya transaksi sehingga tidak bisa dihapus. Hapus centang Aktif untuk menonaktifkannya.
        </p>
      )}
    </form>
  );
}

function Field({
  label,
  id,
  error,
  hint,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-zinc-500">{hint}</p>}
      {error && <p className={fieldErrorClass}>{error}</p>}
    </div>
  );
}
