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

## Login

- Semua halaman butuh login, kecuali `/login`. Yang belum login diarahkan ke `/login`, lalu dikembalikan ke halaman tujuan setelah berhasil masuk.
- Pendaftaran publik dimatikan. Akun dibuat oleh pemilik di dashboard Supabase (Authentication > Users > Add user), dengan email dan password. Centang "Auto Confirm User".
- Nama yang tampil di aplikasi diambil dari metadata `display_name` akun. Kalau kosong, dipakai bagian depan email. Di Supabase lokal, akun bisa dibuat di Studio (http://127.0.0.1:54323).

## Master barang dan seed

- Halaman `/barang`: daftar barang dengan stok dan pencarian, tambah (`/barang/baru`), ubah dan nonaktifkan (`/barang/[id]/ubah`). Barang tanpa transaksi bisa dihapus; barang yang sudah punya transaksi hanya bisa dinonaktifkan.
- Daftar barang Napolly dari pemilik ada di `supabase/seed/products.csv` (kolom `code,name,model_type`).
- Impor dengan skrip seed. Skrip login sebagai pemilik (bukan memakai kunci `service_role`), jadi impor tercatat di audit log atas nama pemilik. Aman dijalankan ulang: kode yang sudah ada hanya diperbarui jika nama atau tipenya berubah, dan tidak ada barang yang dinonaktifkan atau dihapus.

Isi `SEED_EMAIL` dan `SEED_PASSWORD` di `.env.local` (atau langsung di terminal), lalu cek dulu tanpa menyimpan:

```bash
npm run seed:products -- --dry-run
```

```bash
npm run seed:products
```

## Transaksi dan sisa stok

- `/`: sisa stok semua barang, dengan ringkasan (total unit, barang aktif, stok habis) dan pencarian. Barang dengan stok 0 ditandai "Habis".
- `/transaksi/baru`: catat Masuk, Keluar, atau Stok awal. Tanggal default hari ini (zona Asia/Jakarta). Satu transaksi bisa berisi beberapa barang; barang yang sama tidak bisa dipilih dua kali. Untuk Keluar, stok saat ini tampil di bawah barang dan jumlah yang melebihinya langsung ditolak di form. Database tetap memeriksa ulang semua tanggal (misalnya transaksi yang tanggalnya dimundurkan).
- `/transaksi`: daftar transaksi terbaru (maksimal 200), dengan filter tanggal, jenis, barang, dan opsi tampilkan yang dihapus. Data dibaca lewat fungsi database `list_transactions`.

## Detail, edit, dan hapus transaksi

- `/transaksi/[id]`: detail transaksi (barang, total, siapa yang mencatat, kapan diubah atau dihapus) dan riwayat perubahannya dari audit log, dalam kalimat yang mudah dibaca (misalnya "N0001 jumlah: 8 → 3").
- `/transaksi/[id]/ubah`: edit semua isi transaksi. Untuk Keluar, angka "stok saat ini" sudah memperhitungkan transaksi yang sedang diedit. Barang nonaktif yang sudah ada di transaksi tetap bisa dipertahankan.
- Hapus: dengan konfirmasi, berupa soft delete. Ditolak jika membuat stok negatif di tanggal mana pun (misalnya menghapus barang masuk yang sudah terjual). Transaksi yang dihapus tetap terlihat dengan filter "tampilkan yang dihapus" dan tidak bisa diubah lagi.

## Kartu stok

- `/barang/[id]`: kartu stok satu barang. Dibuka dengan mengetuk barang di halaman Sisa stok. Isinya stok saat ini, total masuk dan keluar, dan semua baris transaksi dengan saldo berjalan (fungsi database `stock_card`). Urutannya: tanggal, lalu stok awal dan masuk sebelum keluar pada tanggal yang sama. Transaksi yang dihapus bisa ditampilkan (dicoret, tanpa saldo). Tanggal di setiap baris menuju detail transaksinya.

## Log perubahan

- `/log`: semua perubahan transaksi dan barang dari audit log, terbaru di atas, 50 per halaman ("Lihat yang lebih lama"), dengan filter Semua, Transaksi, atau Barang. Setiap entri menunjukkan siapa, kapan, apa yang berubah, dan tautan ke data terkait. Halaman ini hanya untuk dibaca: aplikasi tidak bisa mengubah atau menghapus log (dijaga oleh hak akses database).

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm test` | Test unit (vitest) |
| `npm run seed:products` | Impor barang dari CSV (lihat di atas) |
| `npm run test:db` | Test aturan stok terhadap database (lihat di bawah) |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | ESLint |

## Database

Skema ada di `supabase/migrations/`:

| File | Isi |
|---|---|
| `..._schema.sql` | Tabel `products`, `transactions`, `transaction_items`, `audit_log`, `profiles`, dan trigger profil untuk user baru |
| `..._stock_views.sql` | View `stock_current` (sisa stok per barang) dan fungsi `stock_card(product_id, include_deleted)` (kartu stok dengan saldo berjalan) |
| `..._write_functions.sql` | Fungsi tulis: `save_transaction`, `delete_transaction`, `save_product`, `delete_product` |
| `..._security.sql` | RLS dan hak akses |

Aturan penting:

- Stok tidak disimpan. Stok selalu dihitung dari transaksi yang belum dihapus.
- Aplikasi tidak menulis langsung ke tabel. Semua perubahan lewat fungsi di atas (dipanggil dengan `supabase.rpc(...)`). Fungsi itu mengunci baris barang, memeriksa saldo tidak negatif di setiap tanggal, lalu menulis audit log, semuanya dalam satu transaksi database.
- Hapus transaksi = soft delete (`deleted_at`, `deleted_by`).

Kode error dari fungsi tulis (`error.code` di hasil `supabase.rpc`):

| Kode | Arti |
|---|---|
| `SK001` | Stok akan negatif. `error.message` sudah berisi pesan untuk pengguna, `error.details` berisi JSON `{code, date, balance}` |
| `SK002` | Input tidak valid (pesan dalam Bahasa Indonesia) |
| `SK003` | Data tidak ditemukan |
| `42501` | Belum login |

### Test database

Test di `tests/db/` menguji 8 aturan stok dari bagian 9 handoff, ditambah validasi, master barang, dan RLS.

Dengan Supabase lokal (migrasi diterapkan oleh `db reset`):

```bash
npx supabase db reset
```

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:db
```

Dengan Postgres biasa tanpa Docker: `DB_TEST_BOOTSTRAP=1` membuat database baru `web_stok_test` di server itu, memasang pengganti minimal bagian Supabase (`tests/db/supabase-shim.sql`), lalu menjalankan semua migrasi.

```bash
DB_TEST_BOOTSTRAP=1 DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres npm run test:db
```

## Struktur

- `src/app/`: halaman (App Router).
- `src/lib/supabase/`: klien Supabase untuk browser (`client.ts`), server (`server.ts`), dan penyegar sesi (`proxy.ts`).
- `src/proxy.ts`: proxy Next.js (dulu bernama middleware) yang menyegarkan sesi login di setiap request dan mengarahkan yang belum login ke `/login`.
- `src/lib/auth/`: `getCurrentUser()` (cek login di server, dipakai di setiap halaman dan Server Action), skema form login, pesan error login.
- `src/app/login/`: halaman dan Server Action login.
- `src/app/(app)/`: semua halaman yang butuh login, dengan header (menu dan tombol Keluar).
- `supabase/migrations/`: migrasi skema database. Skema hanya diubah lewat migrasi, bukan lewat dashboard.
- `supabase/config.jsonc`: konfigurasi Supabase lokal. Pendaftaran publik dimatikan (`enable_signup: false`).
- `vercel.json`: fungsi Vercel di region `sin1` (Singapore).

## Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` hanya untuk skrip di server. Jangan pernah diberi awalan `NEXT_PUBLIC_` atau dipakai di kode browser.
- `.env.local` tidak di-commit.
