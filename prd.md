# Product Requirements Document (PRD)
## Sistem Informasi Manajemen Rumah Sakit (SIMRS) — Kelompok 3

### 1. Ringkasan Produk
- **Nama Sistem:** SIMRS Terintegrasi (Pendaftaran, Poliklinik, IGD, Rawat Inap, Farmasi, dan Kasir)
- **Tujuan Utama:** Mengelola operasional pelayanan pasien dari pendaftaran hingga penagihan dan pengambilan obat dengan menjamin integritas data relasional (3NF/BCNF), keamanan pemisahan data identitas vs. medis, konsistensi tarif historis, serta pengendalian konkurensi stok obat.
- **Stack Teknologi Target:**
  - **Database:** MySQL 8.0+ (Engine: InnoDB wajib untuk dukungan transaksi ACID, Foreign Key, dan Row-Level Locking).
  - **Backend:** REST API (Node.js + Express / Python + FastAPI) menggunakan driver MySQL yang mendukung transaksi eksplisit (`BEGIN`, `SELECT ... FOR UPDATE`, `COMMIT`, `ROLLBACK`).
  - **Frontend:** Web Dashboard responsif (React / Next.js + Tailwind CSS) dengan navigasi berbasis peran (*Role-Based Access Control*) dan filter unit layanan.

---

### 2. Peran Pengguna & Hak Akses (RBAC / DCL)
Sistem membagi akses sesuai prinsip pemisahan data identitas (`pasien_identitas`) dan data klinis (`pasien_klinis`):

1. **Petugas Pendaftaran (`petugas_daftar`)**
   - *Akses:* CRUD `pasien_identitas`, Create/Read `kunjungan`, Read `kamar` & `dokter`.
   - *Larangan:* Dilarang keras mengakses `pasien_klinis`, `resep`, dan `detail_resep`.
2. **Dokter (`dokter`)**
   - *Akses:* Read `pasien_identitas`, CRUD `pasien_klinis`, Update diagnosis pada `kunjungan`, Create/Read `rawat_inap`, Create/Read `resep` & `detail_resep`.
3. **Petugas Farmasi (`petugas_farmasi`)**
   - *Akses:* CRUD `obat`, Read/Update status `resep`, Read `detail_resep`, Read terbatas `kunjungan` & `pasien_identitas` (nama & no_rm).
4. **Bagian Keuangan / Kasir (`kasir_keuangan`)**
   - *Akses:* Read/Update `tanggal_keluar` pada `rawat_inap`, Read `kamar`, `resep`, `detail_resep`, dan `pasien_identitas` untuk mencetak tagihan final.
5. **Manajemen / Admin RS (`admin_rs`)**
   - *Akses:* Akses penuh seluruh modul, master data (`dokter`, `kamar`, `obat`), dan laporan analitik lintas unit layanan.

---

### 3. Kebutuhan Fungsional Utama (Core Modules)

#### Modul 1: Pendaftaran Pasien & Anti-Duplikasi Rekam Medis
- **FR-01 (Pencarian NIK Real-Time):** Sebelum membuat `no_rm` baru, petugas wajib mencari pasien berdasarkan `nik` (16 digit) atau `nama_pasien`.
- **FR-02 (Validasi Keunikan NIK):** Sistem menolak pendaftaran baru jika `nik` sudah ada di `pasien_identitas` (menampilkan pesan peringatan beserta `no_rm` lama agar riwayat klinis pasien tidak terpecah).
- **FR-03 (Registrasi Kunjungan Multi-Unit):** Petugas memilih `no_rm`, `id_dokter`, `unit_layanan` (`IGD`, `Rawat Inap`, atau `Poliklinik`), dan `keluhan_utama`.

#### Modul 2: Pelayanan Klinis & Workspace Terdistribusi per Unit
- **FR-04 (Tampilan Fragmentasi Horizontal Unit Layanan):** Dashboard kunjungan menyediakan 3 tab/site terpisah sesuai fragmentasi horizontal: **Unit IGD**, **Unit Rawat Inap**, dan **Unit Poliklinik**, serta 1 tampilan gabungan untuk Manajemen.
- **FR-05 (Rekam Medis Klinis Terpisah):** Dokter mengisi `golongan_darah`, `riwayat_alergi`, `riwayat_penyakit_kronis` pada tabel `pasien_klinis`, serta mengisi `diagnosis` pada tabel `kunjungan`.
- **FR-06 (Peresepan Elektronik):** Dokter membuat header `resep` (`status_resep = 'Menunggu'`) dan menambahkan satu atau lebih item obat ke `detail_resep` dengan menyalin `obat.harga_satuan` saat itu ke kolom `detail_resep.harga_saat_resep`.

#### Modul 3: Manajemen Rawat Inap & Penguncian Tarif Historis
- **FR-07 (Check-In Rawat Inap):** Saat pasien dirujuk rawat inap, sistem memilih kamar berstatus `'Tersedia'`, menyalin nilai `kamar.tarif_harian` saat itu ke `rawat_inap.tarif_saat_inap`, dan mengubah `kamar.status_kamar` menjadi `'Terisi'`.
- **FR-08 (Isolasi Perubahan Tarif Master):** Perubahan `kamar.tarif_harian` oleh Admin tidak boleh mengubah nilai `rawat_inap.tarif_saat_inap` pada transaksi rawat inap yang sudah atau sedang berjalan.
- **FR-09 (Check-Out & Kalkulasi Tagihan):** Saat kasir mengisi `tanggal_keluar`, sistem menghitung lama inap (`GREATEST(1, DATEDIFF(tanggal_keluar, tanggal_masuk))`), mengalikan dengan `tarif_saat_inap`, menjumlahkan biaya obat dari `detail_resep`, dan mengubah status kamar menjadi `'Tersedia'`.

#### Modul 4: Farmasi & Pengendalian Konkurensi Stok Obat (Kritis)
- **FR-10 (Pemrosesan Resep Atomik):** Saat apoteker memproses resep (`status_resep` menjadi `'Selesai'`), sistem mengurangi `obat.stok` sesuai `detail_resep.jumlah_obat`.
- **FR-11 (Pencegahan Dirty Read & Lost Update):** Seluruh proses pengurangan stok wajib dibungkus transaksi database dengan tingkat isolasi minimal `READ COMMITTED` / `REPEATABLE READ` dan penguncian baris eksklusif (`SELECT stok FROM obat WHERE kode_obat = ? FOR UPDATE`).
- **FR-12 (Validasi Stok Negatif):** Jika stok tidak mencukupi (`stok < jumlah_obat`) atau terjadi pembatalan resep, transaksi wajib mengeksekusi `ROLLBACK` sehingga stok kembali utuh.
- **FR-13 (Simulasi Uji Konkurensi pada UI):** Sediakan halaman/modal khusus "Simulasi Konkurensi Farmasi" yang menjalankan dua request paralel (Transaksi T1 di-ROLLBACK dan Transaksi T2 di-COMMIT) pada `OB01` untuk membuktikan secara visual bahwa stok akhir tetap akurat.

#### Modul 5: Laporan & Query Analitik (Aljabar Relasional)
- **FR-14:** Menyediakan 6 tampilan laporan siap pakai sesuai Komponen D:
  1. Daftar kunjungan khusus unit `IGD`.
  2. Daftar kunjungan lengkap dengan nama & spesialisasi dokter (`kunjungan` JOIN `dokter`).
  3. Audit selisih tarif rawat inap (`rawat_inap.tarif_saat_inap < kamar.tarif_harian`).
  4. Gabungan pasien yang pernah dilayani di `IGD` atau `Rawat Inap` (`UNION`).
  5. Pasien terdaftar yang belum pernah `Rawat Inap` (`NOT IN` / `LEFT JOIN IS NULL`).
  6. Pasien yang pernah ke `Poliklinik` sekaligus `IGD` (`INTERSECT`).

---

### 4. Skema Basis Data
Gunakan sepenuhnya skema 9 relasi yang terdefinisi pada berkas `SBD3F_Kelompok3_Teori_RumahSakit.sql` tanpa mengubah nama tabel, nama kolom, kunci primer, maupun kunci asing.