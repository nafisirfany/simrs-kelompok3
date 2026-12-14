# Sistem Informasi Manajemen Rumah Sakit (SIMRS) — Kelompok 3

Aplikasi full-stack SIMRS untuk Tugas Kelompok Sistem Basis Data (Kelas 3F — Topik 3) yang mengimplementasikan seluruh aturan bisnis pada [prd.md](prd.md) dan skema 9 relasi MySQL 8.0+ InnoDB pada [SBD3F_Kelompok3_Teori_RumahSakit.sql](SBD3F_Kelompok3_Teori_RumahSakit.sql) (sinkron dengan [database.sql](database.sql)).

---

## Arsitektur & Fitur Utama

1. **Skema Basis Data 9 Tabel & Stored Procedure (MySQL 8.0+ InnoDB)**
   - Menggunakan persis 9 tabel: `pasien_identitas`, `pasien_klinis`, `dokter`, `kamar`, `kunjungan`, `rawat_inap`, `obat`, `resep`, `detail_resep` beserta seluruh constraint (`PRIMARY KEY`, `UNIQUE`, `CHECK`, `FOREIGN KEY`), index, serta stored procedure `sp_proses_pengurangan_stok`.
2. **RBAC & Pemisahan Fragmen Vertikal (`pasien_identitas` vs `pasien_klinis`)**
   - 5 Peran: `petugas_daftar`, `dokter`, `petugas_farmasi`, `kasir_keuangan`, dan `admin_rs`.
   - Middleware RBAC pada backend menolak akses `petugas_daftar`, `petugas_farmasi`, dan `kasir_keuangan` ke endpoint `pasien_klinis` dengan status `403 Forbidden`.
   - **Role Switcher** pada header frontend memudahkan penguji menguji perbedaan hak akses secara langsung.
3. **Anti-Duplikasi NIK (Pendaftaran)**
   - Pencarian real-time 16-digit NIK dan pengecekan duplikasi sebelum `INSERT` ke `pasien_identitas`.
4. **Fragmentasi Horizontal Layanan Unit**
   - Filter kunjungan per unit: `IGD`, `Rawat Inap`, `Poliklinik`, dan tampilan gabungan untuk Admin/Dokter.
5. **Rawat Inap & Isolasi Tarif Historis**
   - Check-in menyalin `kamar.tarif_harian` ke `rawat_inap.tarif_saat_inap` dan mengubah status kamar menjadi `Terisi` dalam 1 transaksi.
   - Demo perubahan tarif master kamar (`PUT /api/kamar/:kode_kamar/tarif`) tidak memengaruhi `tarif_saat_inap` historis.
   - Check-out menghitung `GREATEST(1, DATEDIFF(tanggal_keluar, tanggal_masuk)) * tarif_saat_inap + total_obat` dan mengembalikan status kamar menjadi `Tersedia`.
6. **Farmasi & Simulasi Konkurensi (`SELECT ... FOR UPDATE`)**
   - Pemrosesan resep atomik dengan tingkat isolasi `REPEATABLE READ` dan row-level locking (`FOR UPDATE`).
   - Endpoint `POST /api/simulasi-konkurensi` menjalankan dua koneksi paralel (T1 mengurangi 10 unit lalu `ROLLBACK`, T2 mengurangi 5 unit lalu `COMMIT`) untuk membuktikan bebas *dirty read* dan *lost update*.
7. **6 Laporan Analitik (Aljabar Relasional — Komponen D)**
   - Seleksi & Proyeksi ($\sigma, \pi$) kunjungan unit IGD, Natural Join dua relasi ($\bowtie$) kunjungan–dokter, Theta Join bukan kesamaan ($\bowtie_\theta$) audit tarif, Union ($\cup$) pasien IGD atau Rawat Inap, Set Difference ($-$) pasien belum Rawat Inap, dan Set Intersection ($\cap$) pasien Poliklinik sekaligus IGD.

---

## Prasyarat

- **Node.js** v18+ (disarankan v20+ / v24+) dan **npm**
- **MySQL Server 8.0+** (Engine **InnoDB**)

---

## 1. Setup Database MySQL

Anda dapat mengimpor file SQL menggunakan MySQL CLI **atau** menggunakan skrip seeder Node.js bawaan.

### Opsi A — Menggunakan MySQL CLI
```bash
mysql -u root -p < database.sql
```

### Opsi B — Menggunakan Skrip Seeder Backend (Setelah Konfigurasi `.env`)
```bash
cd backend
cp .env.example .env
# Sesuaikan DB_HOST, DB_USER, DB_PASSWORD pada backend/.env
npm install
npm run db:seed
```

---

## 2. Menjalankan Backend (Node.js + Express + mysql2)

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
Backend akan berjalan di `http://localhost:5000` (endpoint utama `http://localhost:5000/api`).

### Menjalankan Unit & Integration Test Backend
```bash
cd backend
npm test
```

---

## 3. Menjalankan Frontend (React + Vite + Tailwind CSS)

Buka terminal baru:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend akan berjalan di `http://localhost:5173`.

### Build Produksi Frontend
```bash
cd frontend
npm run build
```

---

## Daftar Endpoint Utama REST API

| Modul | Method & Path | Peran Diizinkan |
|---|---|---|
| Auth / Role Switcher | `GET /api/auth/roles`, `POST /api/auth/switch-role` | Publik |
| Dashboard | `GET /api/dashboard` | Semua 5 Peran |
| Pendaftaran (P1) | `GET /api/pasien`, `GET /api/pasien/check-nik/:nik`, `POST /api/pasien` | `petugas_daftar`, `admin_rs` (Read terbatas untuk peran lain) |
| Data Klinis (P2) | `GET /api/pasien/:no_rm/klinis`, `PUT /api/pasien/:no_rm/klinis` | **Hanya** `dokter`, `admin_rs` (Diblokir untuk `petugas_daftar`) |
| Kunjungan (Unit) | `GET /api/kunjungan?unit_layanan=IGD\|Rawat Inap\|Poliklinik`, `POST /api/kunjungan` | `petugas_daftar`, `dokter`, `petugas_farmasi` (terbatas), `admin_rs` |
| Diagnosis | `PATCH /api/kunjungan/:id_kunjungan/diagnosis` | `dokter`, `admin_rs` |
| Rawat Inap & Kasir | `GET /api/rawat-inap`, `POST /api/rawat-inap/checkin`, `POST /api/rawat-inap/checkout` | `dokter` (checkin), `kasir_keuangan` (checkout), `admin_rs` |
| Master Kamar Tarif | `PUT /api/kamar/:kode_kamar/tarif` | `admin_rs` |
| Farmasi & Konkurensi | `GET /api/resep`, `POST /api/resep`, `POST /api/resep/:id/proses`, `POST /api/simulasi-konkurensi` | `dokter` (buat resep), `petugas_farmasi` (proses & simulasi), `admin_rs` |
| 6 Laporan Analitik | `GET /api/laporan/{kunjungan-igd,kunjungan-dokter,audit-tarif,pasien-igd-atau-inap,pasien-belum-inap,pasien-poli-dan-igd}` | `admin_rs` |

> **Catatan Pengujian API langsung (curl/Postman):** Sertakan header `x-user-role: admin_rs` (atau `petugas_daftar`, `dokter`, `petugas_farmasi`, `kasir_keuangan`).
