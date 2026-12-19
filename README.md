# web-stok: Aplikasi Stok Furnitur Napolly

Aplikasi web untuk mencatat barang masuk dan barang keluar, menghitung sisa stok otomatis, menyimpan histori lengkap, dan **menolak transaksi yang membuat stok negatif**. Dengan begitu, kalau ada barang masuk yang lupa dicatat, langsung ketahuan. Brief lengkap ada di [HANDOFF-Aplikasi-Stok-Furnitur.md](HANDOFF-Aplikasi-Stok-Furnitur.md).

Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres + Auth), zod + react-hook-form, vitest. Deploy: Vercel + Supabase (region Singapore).

## Halaman

| Rute | Isi |
|---|---|
| `/login` | Login dengan email dan password. Semua halaman lain butuh login. |
| `/` | Sisa stok semua barang: ringkasan (total unit, barang aktif, stok habis), pencarian, dan tanda "Habis" untuk stok 0. Ketuk barang untuk membuka kartu stoknya. |
| `/transaksi` | Daftar transaksi (200 terbaru) dengan filter tanggal, jenis, barang, dan "tampilkan yang dihapus". |
| `/transaksi/baru` | Catat Masuk, Keluar, atau Stok awal. Satu transaksi bisa berisi beberapa barang. Untuk Keluar, stok saat ini tampil di bawah barang. |
| `/transaksi/[id]` | Detail transaksi, tombol ubah dan hapus, serta riwayat perubahannya. |
| `/transaksi/[id]/ubah` | Edit transaksi. |
| `/barang` | Master barang: daftar, tambah, ubah, nonaktifkan. |
| `/barang/[id]` | Kartu stok: histori masuk dan keluar dengan saldo berjalan. |
| `/log` | Audit log semua perubahan, terbaru di atas. Hanya bisa dibaca. |

## Aturan stok

Aturan ini dijaga oleh database, bukan hanya oleh tampilan aplikasi. Detailnya ada di bagian 5 handoff.

- **Stok tidak disimpan sebagai angka.** Stok selalu dihitung dari transaksi yang belum dihapus: stok awal + masuk − keluar.
- **Saldo tidak boleh negatif di tanggal mana pun.** Pada tanggal yang sama, stok awal dan masuk dihitung lebih dulu daripada keluar. Kalau ada satu saja titik yang negatif, seluruh operasi ditolak dengan pesan seperti: "Stok N0001 pada 5 Des 2026 akan menjadi -8. Transaksi ditolak." Ini berlaku untuk buat, edit (termasuk mengubah tanggal), dan hapus.
- **Hapus berarti soft delete.** Data tetap tersimpan dan bisa ditampilkan lagi lewat filter.
- **Setiap perubahan transaksi dan barang masuk audit log:** siapa, kapan, dan nilai sebelum serta sesudahnya. Log tidak bisa diubah dari aplikasi.
- **Barang yang sudah punya transaksi tidak bisa dihapus**, hanya dinonaktifkan. Barang nonaktif tidak muncul di pilihan transaksi baru.
- **Aman untuk penyimpanan bersamaan.** Fungsi tulis mengunci baris barang yang terdampak sebelum memeriksa saldo, jadi dua orang yang menyimpan bersamaan tidak bisa sama-sama lolos melebihi stok.

## Menjalankan di komputer sendiri

Butuh Node.js 22 dan Docker Desktop (untuk Supabase lokal).

1. Pasang dependensi:

   ```bash
   npm install
   ```

2. Jalankan Supabase lokal. Perintah ini juga menerapkan semua migrasi di `supabase/migrations/`.

   ```bash
   npx supabase start
   ```

3. Salin `.env.example` menjadi `.env.local`. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari keluaran perintah berikut:

   ```bash
   npx supabase status
   ```

4. Buat akun di Supabase Studio (http://127.0.0.1:54323): menu Authentication, lalu Users, lalu Add user. Isi email dan password, dan centang "Auto Confirm User".

5. Isi `SEED_EMAIL` dan `SEED_PASSWORD` di `.env.local` dengan akun itu, lalu impor daftar barang:

   ```bash
   npm run seed:products
   ```

6. Jalankan aplikasi, lalu buka http://localhost:3000:

   ```bash
   npm run dev
   ```

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm test` | Test unit (vitest) |
| `npm run test:db` | Test aturan stok terhadap database (lihat di bawah) |
| `npm run seed:products` | Impor barang dari `supabase/seed/products.csv`. Tambahkan `-- --dry-run` untuk mengecek tanpa menyimpan. |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | ESLint |

## Test

- **Test unit** (`npm test`): validasi form, format tanggal dan Rupiah, pembacaan CSV, rencana seed, pesan error, dan deskripsi audit log.
- **Test database** (`tests/db/`): 8 aturan stok dari bagian 9 handoff (barang keluar melebihi stok, hapus masuk yang sudah terpakai, edit tanggal, edit ganti barang, masuk dan keluar di tanggal sama, soft delete dan audit, dua penyimpanan bersamaan, `stock_current` sama dengan saldo kartu stok), ditambah validasi input, aturan master barang, RLS, dan fungsi baca.

Menjalankan test database dengan Supabase lokal:

```bash
npx supabase db reset
```

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:db
```

Di PowerShell, isi variabelnya dulu dengan `$env:DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"`, lalu jalankan `npm run test:db`.

Tanpa Docker, test juga bisa dijalankan di Postgres biasa. `DB_TEST_BOOTSTRAP=1` membuat database baru `web_stok_test`, memasang pengganti minimal bagian Supabase (`tests/db/supabase-shim.sql`), lalu menjalankan semua migrasi:

```bash
DB_TEST_BOOTSTRAP=1 DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres npm run test:db
```

## Deploy ke Vercel + Supabase

1. **Buat proyek Supabase** di region Singapore (Southeast Asia, `ap-southeast-1`).
2. **Terapkan migrasi** dari komputer Anda, di folder repo. `<project-ref>` ada di URL dashboard proyek.

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref <project-ref>
   ```

   ```bash
   npx supabase db push
   ```

3. **Atur Auth di dashboard Supabase** (Authentication):
   - Matikan pendaftaran publik ("Allow new users to sign up").
   - Isi Site URL dengan alamat aplikasi di Vercel (setelah langkah 5).
   - Buat akun pemilik di Users, lalu Add user, dengan "Auto Confirm User" dicentang. Kalau ingin nama yang tampil bukan bagian depan email, isi `display_name` di user metadata.
4. **Impor repo di Vercel** (Add New, lalu Project, lalu pilih `jordyliman/web-stok`). Isi environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL dari Supabase (Project Settings, lalu API).
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: anon (public) key dari halaman yang sama.

   Jangan masukkan kunci `service_role` ke Vercel. Aplikasi ini tidak membutuhkannya. Region fungsi Vercel sudah diatur ke `sin1` lewat `vercel.json`.
5. **Deploy**, lalu login dengan akun pemilik.
6. **Impor barang** dari komputer Anda. Isi `.env.local` dengan URL dan anon key produksi serta email dan password pemilik, lalu jalankan:

   ```bash
   npm run seed:products -- --dry-run
   ```

   ```bash
   npm run seed:products
   ```

7. **Uji satu siklus di produksi:** stok awal, masuk, keluar, edit, hapus. Cek juga halaman Log.

### Yang perlu dicek pemilik setelah deploy

Dua hal ini belum dipastikan, dan aturannya bisa berubah, jadi cek di halaman paket dan dokumentasi Supabase yang terbaru.

- **Backup.** Cek kebijakan backup dan lama penyimpanannya di paket Supabase yang dipakai. Tanpa backup, kehilangan data berarti kehilangan seluruh histori stok. Kalau paketnya tidak menyediakan backup yang memadai, buat ekspor berkala sendiri, misalnya `npx supabase db dump --linked --data-only -f backup.sql` (cek dulu opsi perintah ini di dokumentasi Supabase CLI) atau ekspor CSV manual dari dashboard.
- **Proyek tidur.** Paket gratis Supabase bisa menjeda proyek yang tidak aktif dalam jangka waktu tertentu. Cek ketentuan terbarunya, supaya aplikasi tidak tiba-tiba tidak bisa dibuka.

## Struktur kode

- `src/app/login/`: halaman dan Server Action login.
- `src/app/(app)/`: semua halaman yang butuh login, dengan header (menu dan tombol Keluar akun). Ada juga halaman error dan 404 untuk bagian ini.
- `src/components/`: komponen yang dipakai bersama (tabel barang, lencana, riwayat audit, kelas gaya).
- `src/lib/`: logika aplikasi. Isinya `auth/` (`getCurrentUser()`, dipakai di setiap halaman dan Server Action), `supabase/` (klien browser dan server, penyegar sesi), `products/`, `transactions/`, `audit/`, format tanggal dan Rupiah, dan pemetaan error database.
- `src/proxy.ts`: proxy Next.js (dulu bernama middleware) yang menyegarkan sesi login dan mengarahkan yang belum login ke `/login`.
- `supabase/migrations/`: skema database. Skema hanya diubah lewat migrasi, bukan lewat dashboard.
- `supabase/seed/products.csv`: daftar barang Napolly dari pemilik.
- `scripts/seed-products.ts`: skrip impor barang.
- `tests/db/`: test database.

### Database

| Migrasi | Isi |
|---|---|
| `..._schema.sql` | Tabel `products`, `transactions`, `transaction_items`, `audit_log`, `profiles`, dan trigger profil untuk user baru |
| `..._stock_views.sql` | View `stock_current` dan fungsi `stock_card` (kartu stok dengan saldo berjalan) |
| `..._write_functions.sql` | Fungsi tulis: `save_transaction`, `delete_transaction`, `save_product`, `delete_product` |
| `..._security.sql` | RLS dan hak akses |
| `..._list_transactions.sql` | Fungsi baca daftar transaksi dengan filter |
| `..._transaction_detail_and_audit.sql` | Fungsi baca `get_transaction` dan `audit_entries` |

Aplikasi tidak menulis langsung ke tabel. Semua perubahan lewat fungsi tulis (dipanggil dengan `supabase.rpc(...)`), yang mengunci barang, memeriksa saldo, dan menulis audit log dalam satu transaksi database.

Kode error dari fungsi tulis (`error.code` di hasil `supabase.rpc`):

| Kode | Arti |
|---|---|
| `SK001` | Stok akan negatif. `error.message` sudah berisi pesan untuk pengguna, dan `error.details` berisi JSON `{code, date, balance}`. |
| `SK002` | Input tidak valid (pesan dalam Bahasa Indonesia) |
| `SK003` | Data tidak ditemukan |
| `42501` | Belum login |

## Keamanan

- Row Level Security aktif di semua tabel. User yang login boleh membaca semua data, tetapi menulis hanya lewat fungsi database. User yang belum login (anon) tidak bisa membaca apa pun.
- Pendaftaran publik dimatikan. Akun dibuat manual oleh pemilik.
- Aplikasi dan skrip seed hanya memakai anon key dan sesi login. Kunci `service_role` tidak dipakai di mana pun. Jangan pernah memberinya awalan `NEXT_PUBLIC_`.
- `.env.local` tidak di-commit.

## Belum termasuk versi 1

Sesuai handoff, fitur berikut sengaja belum dibuat: 2FA, role dan hak akses per user (semua user bisa edit dan hapus, karena itu ada audit log), stock opname penuh, alasan barang keluar, multi-gudang, mode offline, integrasi WhatsApp, faktur atau pajak, dan ekspor CSV.
