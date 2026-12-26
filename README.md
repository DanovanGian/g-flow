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
