"use client";

import { callAction } from "@/lib/action-call";
import { useState, useTransition } from "react";
import { dangerButtonClass, errorBoxClass } from "@/components/styles";
import { useResetOnHide } from "@/lib/hooks/use-reset-on-hide";
import { deleteTransaction } from "../actions";

export function DeleteTransactionButton({ id, label }: { id: string; label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  useResetOnHide(() => setError(null));

  const onClick = () => {
    if (
      !window.confirm(
        `Hapus transaksi ${label}?\n\nTransaksi tidak lagi dihitung di stok, tetapi datanya tetap tersimpan dan bisa dilihat dengan filter "tampilkan yang dihapus".`,
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await callAction(() => deleteTransaction(id));
      if (result?.error) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={onClick} disabled={pending} className={dangerButtonClass}>
        {pending ? "Menghapus..." : "Hapus transaksi"}
      </button>
      {error && (
        <p role="alert" className={errorBoxClass}>
          {error}
        </p>
      )}
    </div>
  );
}
