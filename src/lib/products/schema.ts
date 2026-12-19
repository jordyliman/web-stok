import { z } from "zod";

export const productSchema = z.object({
  code: z.string().trim().min(1, "Kode barang wajib diisi.").max(50, "Kode barang maksimal 50 karakter."),
  name: z.string().trim().min(1, "Nama barang wajib diisi.").max(200, "Nama barang maksimal 200 karakter."),
  model_type: z.string().trim().max(100, "Tipe model maksimal 100 karakter."),
  is_active: z.boolean(),
});

export type ProductInput = z.infer<typeof productSchema>;

export const uuidSchema = z.uuid();
