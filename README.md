# TugasNaila — Portal Daftar Tugas Kuliah

Aplikasi web manajemen daftar tugas perkuliahan berbasis **TypeScript** dan **Vite** untuk tugas mata kuliah **Pemrograman Aplikasi Web (PAW)**.

- **Nama:** Naila Ramadhani
- **NIM:** 1247050026
- **Kelas:** C
- **Demo Aplikasi:** `https://<nama-proyek>.vercel.app` *(perbarui setelah deploy Vercel)*


## Fitur Utama

- **Manajemen Tugas (CRUD):** Tambah, edit, ubah status (`Belum Selesai` / `Selesai`), dan hapus tugas perkuliahan.
- **Filter Status:** Menyaring daftar tugas berdasarkan kategori `Semua`, `Selesai`, dan `Belum`.
- **Lampiran Pengumpulan:** Mendukung pengumpulan berupa link tugas maupun unggah file dokumen lokal.
- **Penyimpanan Persisten:** Data tugas tersimpan langsung di `localStorage` browser.
- **Tampilan Responsif:** Menyesuaikan ukuran layar desktop/laptop maupun perangkat mobile.


## Teknologi & Konsep Teknis

- **TypeScript:** Digunakan untuk keamanan tipe data (`string`, `number`, `boolean`, `Array`, `interface`, *type alias*, *union type*, dan *generics*).
- **Vite:** *Build tool* modern yang menangani kompilasi TypeScript dan *bundling* aset produksi ke folder `dist/`.
- **Environment Variables:** Konfigurasi variabel lingkungan menggunakan prefix `VITE_` melalui file `.env` (diabaikan di Git melalui `.gitignore`) dengan template pada `.env.example`.


## Cara Menjalankan di Lokal

1. **Install dependencies**
   ```bash
   npm install

    **Catatan:** Proyek dikelola menggunakan Git dengan alur branch, pull request, dan penyelesaian conflict.