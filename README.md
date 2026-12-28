# G-Flow

Aplikasi manajemen cash flow: bagi pemasukan ke segmen anggaran, dan sisa tiap bulan otomatis menjadi tabungan untuk wishlist.

## Fitur
- Anggaran bulanan per segmen
- Pengeluaran dengan bukti (JPG/PNG/PDF) atau alasan tanpa bukti
- Notifikasi saat pengeluaran mencapai 50%, 80%, dan 100%
- Tutup bulan: sisa masuk tabungan, minus memotong tabungan
- Wishlist berdasarkan prioritas

## Teknologi
- API: Go, Gin, GORM, PostgreSQL, JWT
- Web: React, TypeScript, Vite, Tailwind CSS

## Menjalankan
1. Buat database: `createdb gflow`
2. API: `cd api`, salin `.env.example` ke `.env`, isi nilainya, lalu `go run .`
3. Web: `cd web && npm install && npm run dev`
4. Buka http://localhost:5173

## Data demo

Untuk mencoba semua halaman dengan akun terpisah, jalankan seeder dari folder `api`:

```sh
SEED_EMAIL=demo@example.test SEED_PASSWORD='password-demo-kamu' go run ./cmd/seed
```

Seeder membuat akun jika belum ada, lalu mengisi anggaran dua bulan, pemasukan/pengeluaran (termasuk satu bukti PDF demo), tabungan, wishlist, notifikasi, invoice, dan jadwal pembayaran. Gunakan password minimal 8 karakter untuk akun baru. Setelah selesai, masuk ke aplikasi dengan email dan password tersebut.

Seeder dapat dijalankan ulang dengan email yang sama untuk melengkapi transaksi Cash Flow minggu berjalan pada akun demo lama. Proses ini idempoten dan tidak mengubah password atau mengisi akun non-demo.

Seeder tidak menghapus data. Seeder menolak akun yang sudah berisi data dan aman dijalankan ulang untuk akun demo yang sudah diisi. Jika email sudah terdaftar, password akun tidak diubah.
