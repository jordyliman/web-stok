import { z } from "zod";
import { isIsoDate } from "@/lib/dates";

const MAX_PRICE_DIGITS = 15;

/**
 * Transaction form. Number fields stay strings while typing (what an input
 * gives) and are turned into integers here, so the same schema validates the
 * form in the browser and the Server Action on the server.
 */
export const transactionItemSchema = z.object({
  product_id: z.string().min(1, "Pilih barang.").pipe(z.uuid("Pilih barang.")),
  qty: z
    .string()
    .trim()
    .min(1, "Jumlah wajib diisi.")
    .regex(/^\d+$/, "Jumlah harus bilangan bulat.")
    .transform(Number)
    .refine((n) => n > 0, "Jumlah harus lebih dari 0.")
    .refine((n) => n <= 2147483647, "Jumlah terlalu besar."),
  unit_price: z
    .string()
    .trim()
    .regex(/^\d*$/, "Harga harus bilangan bulat tanpa titik atau koma.")
    .refine((s) => s.length <= MAX_PRICE_DIGITS, "Harga terlalu besar.")
    .transform((s) => (s === "" ? 0 : Number(s))),
});

export const transactionSchema = z
  .object({
    type: z.enum(["stok_awal", "masuk", "keluar"], "Pilih jenis transaksi."),
    trx_date: z.string().refine(isIsoDate, "Tanggal tidak valid."),
    party_name: z.string().trim().max(200, "Nama maksimal 200 karakter."),
    note: z.string().trim().max(1000, "Catatan maksimal 1000 karakter."),
    items: z.array(transactionItemSchema).min(1, "Transaksi harus berisi minimal 1 barang."),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.items.forEach((item, index) => {
      if (!item.product_id) return;
      if (seen.has(item.product_id)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "product_id"],
          message: "Barang ini sudah dipilih di baris lain.",
        });
      }
      seen.add(item.product_id);
    });
  });

export type TransactionFormInput = z.input<typeof transactionSchema>;
export type TransactionFormOutput = z.output<typeof transactionSchema>;

export function emptyItem(): TransactionFormInput["items"][number] {
  return { product_id: "", qty: "", unit_price: "" };
}
