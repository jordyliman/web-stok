# HANDOFF: Aplikasi Stok Furnitur (Napolly)

Dokumen ini adalah brief lengkap untuk Claude Code. Baca seluruhnya sebelum menulis kode. Jika ada hal yang bertentangan dengan dokumen ini atau belum jelas, tanyakan dulu ke pemilik (Jordy), jangan mengarang aturan bisnis.

Bahasa antarmuka aplikasi: **Bahasa Indonesia**. Nama variabel, tabel, dan kode: bahasa Inggris.

---

## 1. Latar belakang dan tujuan

Pemilik menjual furnitur (khususnya lemari) merek **Napolly** dengan beberapa tipe model. Saat ini pembelian dan penjualan dicatat di Excel dan sisa stok dihitung manual.

Masalah:
1. Sulit mengetahui sisa stok yang sebenarnya saat ini.
2. Total stok di Excel selisih jika lupa mencatat barang masuk atau barang keluar.

Tujuan aplikasi: mencatat barang masuk dan barang keluar lewat web, menghitung sisa stok otomatis, menyimpan histori lengkap, dan **menolak transaksi yang membuat stok negatif** sehingga lupa mencatat barang masuk langsung ketahuan.

Ukuran keberhasilan (diukur pemilik, bukan oleh kode): selisih stok sistem vs hitung fisik < 2% saat stock opname setelah 2 bulan pemakaian.

## 2. Pengguna

- Saat ini 1 orang (pemilik). Kemungkinan bertambah 1 karyawan.
- Semua user bisa melihat laporan stok dan mencatat transaksi. **Belum ada role.**
- Dipakai dari laptop dan HP (desain responsif, mobile-first untuk form input). Internet stabil, tidak perlu mode offline.
- Volume kecil: sekitar 1 sampai 3 transaksi per hari.

## 3. Ruang lingkup versi 1

### Termasuk
- Login username/email + password (tanpa 2FA).
- Master barang (kode, nama, tipe model).
- Transaksi barang masuk, barang keluar, dan stok awal. Satu transaksi bisa berisi beberapa barang.
- Hitung stok otomatis dan halaman sisa stok.
- Kartu stok per barang (histori masuk/keluar dengan saldo berjalan).
- Edit dan hapus transaksi dengan aturan di bagian 5.
- Audit log semua perubahan.

### Sengaja BELUM dibuat (jangan dikerjakan)
- Autentikasi 2 faktor: dinilai rumit, ditunda.
- Role dan hak akses per user: ditunda. Konsekuensinya semua user bisa edit dan hapus, sehingga audit log wajib ada.
- Fitur stock opname penuh (stok awal cukup lewat transaksi jenis `stok_awal`).
- Pembedaan alasan barang keluar (terjual, retur, rusak): tidak diperlukan.
- Multi-gudang, mode offline, integrasi WhatsApp, faktur atau pajak.

## 4. Tech stack

- **Next.js** (App Router) + **TypeScript** + **Tailwind CSS**
- **Supabase**: Postgres + Auth (email dan password). Gunakan `@supabase/ssr`.
- Validasi form: `zod` + `react-hook-form`
- Test: `vitest` untuk logika yang berjalan di sisi aplikasi; test SQL untuk fungsi stok (lihat bagian 9)
- Deploy: **Vercel** (frontend) + **Supabase** (database). Rekomendasi region database: Singapore (ap-southeast-1), dan Vercel function region `sin1`.
- Skema database dikelola lewat migrasi di `supabase/migrations/` (Supabase CLI), bukan klik manual di dashboard.

## 5. Aturan bisnis (WAJIB dipatuhi)

1. **Stok tidak disimpan sebagai angka tersendiri.** Stok selalu dihitung dari transaksi: `stok = Σ(stok_awal + masuk) − Σ(keluar)` dari transaksi yang belum dihapus. Ini mencegah angka menyimpang dari histori.
2. **Jenis transaksi:** `stok_awal` dan `masuk` menambah stok, `keluar` mengurangi stok.
3. **Stok tidak boleh negatif di titik waktu mana pun.** Untuk setiap barang yang terdampak oleh suatu operasi (buat, edit, hapus), saldo berjalan harus >= 0 di akhir setiap tanggal, dihitung urut berdasarkan `trx_date`. Pada tanggal yang sama, `stok_awal` dan `masuk` dihitung lebih dulu daripada `keluar` (karena data hanya punya tanggal, tanpa jam). Jika ada satu saja titik yang negatif, operasi **ditolak seluruhnya** dengan pesan yang menyebut kode barang, tanggal, dan saldo yang akan terjadi.
   - Contoh: masuk 10 (1 Des), keluar 8 (5 Des). Menghapus transaksi masuk itu ditolak karena saldo 5 Des menjadi −8.
   - Mengedit tanggal ke tanggal lebih lampau atau lebih baru juga harus lolos aturan yang sama (backdate diperbolehkan selama aturan ini lolos).
4. **Hapus = soft delete.** Isi `deleted_at` dan `deleted_by`; data tidak hilang. Transaksi yang dihapus tidak dihitung di stok, tetapi tetap tampil di histori jika filter "tampilkan yang dihapus" aktif.
5. **Setiap perubahan masuk audit log:** siapa, kapan, aksi (buat/ubah/hapus), nilai sebelum dan sesudah (JSON). Log tidak bisa diedit atau dihapus dari aplikasi.
6. Jumlah (`qty`) bilangan bulat > 0. Harga dalam Rupiah, bilangan bulat >= 0. Satu transaksi minimal 1 baris barang. Barang yang sama tidak boleh muncul dua kali dalam satu transaksi.
7. Barang tidak boleh dihapus jika sudah punya transaksi; hanya bisa dinonaktifkan (`is_active = false`). Barang nonaktif tidak muncul di pilihan form baru, tetapi tetap tampil di histori.
8. Semua operasi tulis yang menyentuh stok harus **atomik** (satu transaksi database) dan aman terhadap dua orang yang menyimpan bersamaan (kunci baris barang yang terdampak sebelum memeriksa saldo).

## 6. Model data (usulan)

```sql
create type trx_type as enum ('stok_awal', 'masuk', 'keluar');

create table products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,          -- kode baku Napolly
  name text not null,
  model_type text,                    -- tipe model
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  type trx_type not null,
  trx_date date not null,
  party_name text,                    -- supplier (masuk) atau pembeli (keluar)
  note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id)
);

create table transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references transactions(id),
  product_id uuid not null references products(id),
  qty integer not null check (qty > 0),
  unit_price bigint not null default 0 check (unit_price >= 0),
  unique (transaction_id, product_id)
);

create table audit_log (
  id bigint generated always as identity primary key,
  entity text not null,               -- 'transaction' | 'product'
  entity_id uuid not null,
  action text not null,               -- 'create' | 'update' | 'delete'
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default now(),
  before jsonb,
  after jsonb
);

create table profiles (
  id uuid primary key references auth.users(id),
  display_name text not null
);
```

Tambahkan view `stock_current` (stok per barang saat ini) dan fungsi/view untuk kartu stok dengan saldo berjalan.

### Penulisan data lewat fungsi database
Buat fungsi Postgres (RPC), misalnya `save_transaction(...)` (buat dan edit) dan `delete_transaction(id)`. Di dalam satu transaksi database, fungsi ini: mengunci baris barang terdampak, menulis data, menjalankan pemeriksaan aturan 3 untuk semua barang terdampak (termasuk barang lama jika edit mengganti barang), menulis audit log, dan melempar error yang jelas jika ditolak. Aplikasi **tidak** menulis langsung ke `transactions`/`transaction_items`.

### Keamanan (RLS)
- Aktifkan Row Level Security di semua tabel.
- User terautentikasi boleh `select` semuanya; tulis data hanya lewat fungsi RPC. `audit_log` hanya bisa dibaca.
- Pendaftaran publik dimatikan. Akun dibuat manual oleh pemilik di dashboard Supabase.
- Kunci `service_role` tidak pernah dipakai di browser dan tidak diberi awalan `NEXT_PUBLIC_`.

## 7. Halaman dan fitur

| Rute | Isi |
|---|---|
| `/login` | Login email + password. Semua rute lain butuh login. |
| `/` | **Sisa stok saat ini**: tabel kode, nama, tipe model, stok. Ada pencarian. Barang stok 0 ditandai. |
| `/transaksi` | Daftar transaksi dengan filter tanggal, jenis, barang; opsi tampilkan yang dihapus. |
| `/transaksi/baru` | Form transaksi (pilih jenis: masuk, keluar, stok awal). Header: tanggal (default hari ini, zona Asia/Jakarta), nama supplier/pembeli, catatan. Baris barang dinamis: barang, jumlah, harga. Untuk jenis keluar, tampilkan stok saat ini di samping barang yang dipilih. |
| `/transaksi/[id]` | Detail, edit, hapus (dengan konfirmasi), dan riwayat perubahan transaksi itu dari audit log. |
| `/barang` | Daftar master barang: tambah, ubah, nonaktifkan. |
| `/barang/[id]` | Kartu stok: histori masuk/keluar dengan saldo berjalan. |
| `/log` | Audit log seluruh perubahan, terbaru di atas. |

Catatan UX: form harus nyaman dipakai di HP (tombol besar, input angka memakai keyboard numerik). Pesan penolakan stok harus jelas dan dalam Bahasa Indonesia, misalnya "Stok LMR-120 pada 5 Des 2026 akan menjadi -8. Transaksi ditolak."

## 8. Data awal (seed)

- Daftar kode dan nama barang Napolly akan diberikan pemilik dalam file CSV (kolom: `code`, `name`, `model_type`). **Belum tersedia saat dokumen ini ditulis**: minta ke pemilik sebelum membuat skrip impor. Buat skrip seed yang membaca CSV itu.
- Stok awal berasal dari **hitung fisik baru**, dimasukkan pemilik lewat transaksi jenis `stok_awal` setelah aplikasi berjalan. Tidak ada impor transaksi dari Excel lama.
- Akun awal: 1 akun pemilik (dibuat manual di Supabase). Akun karyawan menyusul.

## 9. Pengujian (minimal)

Tulis test otomatis untuk aturan bisnis stok (idealnya langsung terhadap fungsi SQL di database lokal Supabase):
1. Barang keluar melebihi stok ditolak.
2. Hapus transaksi masuk yang stoknya sudah terpakai transaksi keluar ditolak (contoh di aturan 3).
3. Edit tanggal transaksi ke tanggal yang membuat saldo negatif ditolak.
4. Edit yang mengganti barang atau jumlah dan lolos: stok kedua barang benar.
5. Pada tanggal yang sama, masuk dan keluar jumlah setara lolos (masuk dihitung lebih dulu).
6. Soft delete: stok kembali, data tetap ada, audit log terisi nilai sebelum dan sesudah.
7. Dua penyimpanan bersamaan pada barang yang sama tidak bisa sama-sama lolos jika totalnya melebihi stok.
8. Stok dari view `stock_current` sama dengan saldo terakhir di kartu stok.

## 10. Urutan pengerjaan yang disarankan

1. Inisialisasi proyek Next.js + TypeScript + Tailwind, koneksi Supabase, struktur `supabase/migrations`.
2. Migrasi skema, view stok, fungsi RPC, RLS, dan test SQL (bagian 9). **Selesaikan dan lulus test sebelum membuat UI.**
3. Auth: halaman login, proteksi rute, logout.
4. Master barang + skrip seed CSV.
5. Form transaksi (buat), daftar transaksi, halaman sisa stok.
6. Edit dan hapus transaksi, riwayat perubahan, kartu stok, halaman log.
7. Polesan UX mobile, penanganan error, README (cara menjalankan lokal dan deploy).
8. Deploy.

Berhenti dan minta konfirmasi pemilik setelah langkah 2 dan setelah langkah 6.

## 11. Deploy ke Vercel + Supabase

1. Buat proyek Supabase (region Singapore). Jalankan migrasi: `supabase link` lalu `supabase db push`.
2. Di Supabase: matikan pendaftaran publik (Auth settings), buat akun pemilik.
3. Push kode ke GitHub, lalu impor repo di Vercel.
4. Environment variables di Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - (opsional, hanya server) `SUPABASE_SERVICE_ROLE_KEY` untuk skrip seed; jangan dipakai di kode klien.
5. Deploy, login dengan akun pemilik, jalankan skrip seed barang, lalu uji satu siklus: stok awal, masuk, keluar, edit, hapus.

### Hal yang perlu diverifikasi pemilik (belum dipastikan saat dokumen ini ditulis)
- **Backup data:** kebijakan backup dan retensi pada paket Supabase yang dipakai. Tanpa backup, kehilangan data berarti kehilangan seluruh histori stok. Siapkan ekspor berkala (misalnya `pg_dump` terjadwal atau ekspor CSV manual) jika paketnya tidak menyediakan backup yang memadai.
- **Proyek tidur:** paket gratis Supabase dapat menjeda proyek yang tidak aktif dalam jangka waktu tertentu. Cek ketentuan terbarunya agar aplikasi tidak mendadak tidak bisa dibuka.

## 12. Hal yang belum diputuskan (tanyakan ke pemilik saat relevan)

- Daftar kode barang Napolly (CSV): dibutuhkan sebelum seed.
- Email akun pemilik dan (nanti) karyawan.
- Perlu tidaknya ekspor laporan ke CSV: belum diminta, jangan dibuat kecuali diminta.
- Kapan 2FA, role, dan stock opname penuh akan dikerjakan: di luar versi 1.
