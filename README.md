# web-stok: Aplikasi Stok Furnitur Napolly

Aplikasi web untuk mencatat barang masuk dan barang keluar, menghitung sisa stok otomatis, dan menolak transaksi yang membuat stok negatif. Brief lengkap ada di [HANDOFF-Aplikasi-Stok-Furnitur.md](HANDOFF-Aplikasi-Stok-Furnitur.md).

Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres + Auth), zod + react-hook-form, vitest.

## Menjalankan di komputer sendiri

Butuh Node.js 22 dan Docker (untuk Supabase lokal).

```bash
npm install
```

```bash
npx supabase start
```

Salin `.env.example` menjadi `.env.local`, lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari keluaran `npx supabase status`.

```bash
npm run dev
```

Buka http://localhost:3000.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm test` | Test unit (vitest) |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | ESLint |

## Struktur

- `src/app/`: halaman (App Router).
- `src/lib/supabase/`: klien Supabase untuk browser (`client.ts`), server (`server.ts`), dan penyegar sesi (`proxy.ts`).
- `src/proxy.ts`: proxy Next.js (dulu bernama middleware) yang menyegarkan sesi login di setiap request.
- `supabase/migrations/`: migrasi skema database. Skema hanya diubah lewat migrasi, bukan lewat dashboard.
- `supabase/config.jsonc`: konfigurasi Supabase lokal. Pendaftaran publik dimatikan (`enable_signup: false`).
- `vercel.json`: fungsi Vercel di region `sin1` (Singapore).

## Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` hanya untuk skrip di server. Jangan pernah diberi awalan `NEXT_PUBLIC_` atau dipakai di kode browser.
- `.env.local` tidak di-commit.
