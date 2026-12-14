-- ============================================================================
-- TUGAS KELOMPOK SISTEM BASIS DATA (TEORI & PRAKTIKUM) - KELAS 3F
-- Kelompok 3 - Topik 3: Sistem Informasi Rumah Sakit
-- Berkas: SBD3F_Kelompok3_Teori_RumahSakit.sql
-- DBMS Target: MySQL 8.0+ (InnoDB)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- BAGIAN 1: DDL (CREATE DATABASE, CREATE TABLE, ALTER TABLE, CREATE INDEX)
-- ----------------------------------------------------------------------------
DROP DATABASE IF EXISTS db_rs_kelompok3;
CREATE DATABASE db_rs_kelompok3
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_rs_kelompok3;

-- 1. Tabel pasien_identitas (Fragmen Vertikal P1: Data Administratif)
CREATE TABLE pasien_identitas (
    no_rm VARCHAR(15) NOT NULL,
    nik CHAR(16) NOT NULL,
    nama_pasien VARCHAR(100) NOT NULL,
    tanggal_lahir DATE NOT NULL,
    jenis_kelamin ENUM('L', 'P') NOT NULL,
    alamat TEXT NOT NULL,
    no_telepon VARCHAR(15) NOT NULL,
    CONSTRAINT pk_pasien_identitas PRIMARY KEY (no_rm),
    CONSTRAINT uq_pasien_nik UNIQUE (nik)
) ENGINE=InnoDB;

-- 2. Tabel pasien_klinis (Fragmen Vertikal P2: Data Medis Sensitif)
CREATE TABLE pasien_klinis (
    no_rm VARCHAR(15) NOT NULL,
    golongan_darah ENUM('A', 'B', 'AB', 'O', '-') NOT NULL DEFAULT '-',
    riwayat_alergi TEXT NULL,
    riwayat_penyakit_kronis TEXT NULL,
    CONSTRAINT pk_pasien_klinis PRIMARY KEY (no_rm),
    CONSTRAINT fk_klinis_pasien FOREIGN KEY (no_rm)
        REFERENCES pasien_identitas (no_rm)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Tabel dokter
CREATE TABLE dokter (
    id_dokter VARCHAR(10) NOT NULL,
    no_str VARCHAR(30) NOT NULL,
    nama_dokter VARCHAR(100) NOT NULL,
    spesialisasi VARCHAR(50) NOT NULL,
    no_telepon_dokter VARCHAR(15) NOT NULL,
    CONSTRAINT pk_dokter PRIMARY KEY (id_dokter),
    CONSTRAINT uq_dokter_str UNIQUE (no_str)
) ENGINE=InnoDB;

-- 4. Tabel kamar
CREATE TABLE kamar (
    kode_kamar VARCHAR(10) NOT NULL,
    nama_kamar VARCHAR(50) NOT NULL,
    kelas_kamar VARCHAR(20) NOT NULL,
    tarif_harian DECIMAL(12, 2) NOT NULL,
    status_kamar VARCHAR(15) NOT NULL DEFAULT 'Tersedia',
    CONSTRAINT pk_kamar PRIMARY KEY (kode_kamar),
    CONSTRAINT uq_nama_kamar UNIQUE (nama_kamar),
    CONSTRAINT chk_kelas_kamar CHECK (kelas_kamar IN ('VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3')),
    CONSTRAINT chk_tarif_harian CHECK (tarif_harian > 0),
    CONSTRAINT chk_status_kamar CHECK (status_kamar IN ('Tersedia', 'Terisi', 'Perbaikan'))
) ENGINE=InnoDB;

-- 5. Tabel kunjungan (Dasar Fragmentasi Horizontal berdasarkan unit_layanan)
CREATE TABLE kunjungan (
    id_kunjungan VARCHAR(15) NOT NULL,
    no_rm VARCHAR(15) NOT NULL,
    id_dokter VARCHAR(10) NOT NULL,
    tanggal_kunjungan DATETIME NOT NULL,
    unit_layanan VARCHAR(20) NOT NULL,
    keluhan_utama TEXT NOT NULL,
    diagnosis TEXT NULL,
    CONSTRAINT pk_kunjungan PRIMARY KEY (id_kunjungan),
    CONSTRAINT fk_kunjungan_pasien FOREIGN KEY (no_rm)
        REFERENCES pasien_identitas (no_rm)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_kunjungan_dokter FOREIGN KEY (id_dokter)
        REFERENCES dokter (id_dokter)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_unit_layanan CHECK (unit_layanan IN ('IGD', 'Rawat Inap', 'Poliklinik'))
) ENGINE=InnoDB;

-- 6. Tabel rawat_inap (Menyimpan tarif_saat_inap untuk isolasi historis)
CREATE TABLE rawat_inap (
    id_rawat_inap VARCHAR(15) NOT NULL,
    id_kunjungan VARCHAR(15) NOT NULL,
    kode_kamar VARCHAR(10) NOT NULL,
    tanggal_masuk DATETIME NOT NULL,
    tanggal_keluar DATETIME NULL,
    tarif_saat_inap DECIMAL(12, 2) NOT NULL,
    CONSTRAINT pk_rawat_inap PRIMARY KEY (id_rawat_inap),
    CONSTRAINT uq_rawat_inap_kunjungan UNIQUE (id_kunjungan),
    CONSTRAINT fk_inap_kunjungan FOREIGN KEY (id_kunjungan)
        REFERENCES kunjungan (id_kunjungan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_inap_kamar FOREIGN KEY (kode_kamar)
        REFERENCES kamar (kode_kamar)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_tanggal_inap CHECK (tanggal_keluar IS NULL OR tanggal_keluar >= tanggal_masuk),
    CONSTRAINT chk_tarif_saat_inap CHECK (tarif_saat_inap > 0)
) ENGINE=InnoDB;

-- 7. Tabel obat
CREATE TABLE obat (
    kode_obat VARCHAR(10) NOT NULL,
    nama_obat VARCHAR(100) NOT NULL,
    satuan VARCHAR(20) NOT NULL,
    harga_satuan DECIMAL(12, 2) NOT NULL,
    stok INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_obat PRIMARY KEY (kode_obat),
    CONSTRAINT chk_harga_obat CHECK (harga_satuan > 0),
    CONSTRAINT chk_stok_obat CHECK (stok >= 0)
) ENGINE=InnoDB;

-- 8. Tabel resep
CREATE TABLE resep (
    id_resep VARCHAR(15) NOT NULL,
    id_kunjungan VARCHAR(15) NOT NULL,
    tanggal_resep DATETIME NOT NULL,
    status_resep VARCHAR(15) NOT NULL DEFAULT 'Menunggu',
    CONSTRAINT pk_resep PRIMARY KEY (id_resep),
    CONSTRAINT fk_resep_kunjungan FOREIGN KEY (id_kunjungan)
        REFERENCES kunjungan (id_kunjungan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_status_resep CHECK (status_resep IN ('Menunggu', 'Diproses', 'Selesai', 'Batal'))
) ENGINE=InnoDB;

-- 9. Tabel detail_resep (Kunci Gabungan id_resep + kode_obat)
CREATE TABLE detail_resep (
    id_resep VARCHAR(15) NOT NULL,
    kode_obat VARCHAR(10) NOT NULL,
    jumlah_obat INT NOT NULL,
    aturan_pakai VARCHAR(100) NOT NULL,
    harga_saat_resep DECIMAL(12, 2) NOT NULL,
    CONSTRAINT pk_detail_resep PRIMARY KEY (id_resep, kode_obat),
    CONSTRAINT fk_detail_resep FOREIGN KEY (id_resep)
        REFERENCES resep (id_resep)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_detail_obat FOREIGN KEY (kode_obat)
        REFERENCES obat (kode_obat)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_jumlah_obat CHECK (jumlah_obat > 0),
    CONSTRAINT chk_harga_resep CHECK (harga_saat_resep > 0)
) ENGINE=InnoDB;

-- Perintah ALTER TABLE: Menambahkan kolom kontak_darurat pada pasien_identitas
ALTER TABLE pasien_identitas
    ADD COLUMN kontak_darurat VARCHAR(15) NULL AFTER no_telepon;

-- Perintah CREATE INDEX: Mempercepat query fragmentasi horizontal unit_layanan & pencarian nama obat
CREATE INDEX idx_kunjungan_unit_tanggal ON kunjungan (unit_layanan, tanggal_kunjungan);
CREATE INDEX idx_obat_nama ON obat (nama_obat);


-- ----------------------------------------------------------------------------
-- BAGIAN 2: DML (INSERT MULTI-ROW, UPDATE, DELETE, SELECT)
-- ----------------------------------------------------------------------------

-- INSERT Multi-Row pada pasien_identitas
INSERT INTO pasien_identitas (no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat) VALUES
('RM001', '3175011201900001', 'Budi Santoso', '1990-01-12', 'L', 'Jl. Merdeka No. 10, Jakarta Timur', '081234567801', '081234567899'),
('RM002', '3175012505950002', 'Siti Aminah', '1995-05-25', 'P', 'Jl. Melati No. 45, Bekasi', '081234567802', '081234567898'),
('RM003', '3175010809880003', 'Ahmad Fauzi', '1988-09-08', 'L', 'Jl. Cempaka No. 12, Depok', '081234567803', NULL);

-- INSERT Multi-Row pada pasien_klinis
INSERT INTO pasien_klinis (no_rm, golongan_darah, riwayat_alergi, riwayat_penyakit_kronis) VALUES
('RM001', 'O', 'Tidak ada', 'Hipertensi ringan'),
('RM002', 'A', 'Alergi Penisilin', 'Asma'),
('RM003', 'B', 'Tidak ada', NULL);

-- INSERT Multi-Row pada dokter
INSERT INTO dokter (id_dokter, no_str, nama_dokter, spesialisasi, no_telepon_dokter) VALUES
('DR01', 'STR-2021-001122', 'dr. Andi Wijaya, Sp.PD', 'Penyakit Dalam', '081311112201'),
('DR02', 'STR-2022-003344', 'dr. Rina Marlina', 'Dokter Umum / IGD', '081311112202'),
('DR03', 'STR-2020-005566', 'dr. Hendra Kusuma, Sp.B', 'Bedah Umum', '081311112203');

-- INSERT Multi-Row pada kamar
INSERT INTO kamar (kode_kamar, nama_kamar, kelas_kamar, tarif_harian, status_kamar) VALUES
('KM101', 'Mawar 01', 'Kelas 1', 500000.00, 'Terisi'),
('KM102', 'Melati 02', 'Kelas 2', 300000.00, 'Tersedia'),
('KM201', 'Anggrek VIP 01', 'VIP', 1200000.00, 'Tersedia');

-- INSERT Multi-Row pada obat
INSERT INTO obat (kode_obat, nama_obat, satuan, harga_satuan, stok) VALUES
('OB01', 'Paracetamol 500 mg', 'Strip', 10000.00, 50),
('OB02', 'Amoxicillin 500 mg', 'Strip', 25000.00, 40),
('OB03', 'Oralit Sachet', 'Sachet', 5000.00, 100);

-- INSERT Multi-Row pada kunjungan
INSERT INTO kunjungan (id_kunjungan, no_rm, id_dokter, tanggal_kunjungan, unit_layanan, keluhan_utama, diagnosis) VALUES
('KJ001', 'RM001', 'DR01', '2026-11-01 08:30:00', 'Rawat Inap', 'Demam tinggi 4 hari & lemas', 'Demam Berdarah Dengue (DBD)'),
('KJ002', 'RM002', 'DR01', '2026-11-02 10:15:00', 'Poliklinik', 'Kontrol sesak napas berkala', 'Asma Bronkial Terkontrol'),
('KJ003', 'RM001', 'DR02', '2026-11-03 21:45:00', 'IGD', 'Nyeri ulu hati akut dan mual', 'Gastritis Akut'),
('KJ004', 'RM002', 'DR02', '2026-11-05 19:20:00', 'IGD', 'Demam mendadak dan pusing', 'Observasi Febris');

-- INSERT pada rawat_inap (tarif_saat_inap dikunci sebesar 500000.00 sesuai tarif KM101 saat masuk)
INSERT INTO rawat_inap (id_rawat_inap, id_kunjungan, kode_kamar, tanggal_masuk, tanggal_keluar, tarif_saat_inap) VALUES
('RI001', 'KJ001', 'KM101', '2026-11-01 10:00:00', '2026-11-03 12:00:00', 500000.00);

-- INSERT pada resep & detail_resep
INSERT INTO resep (id_resep, id_kunjungan, tanggal_resep, status_resep) VALUES
('RS001', 'KJ001', '2026-11-01 09:15:00', 'Selesai'),
('RS002', 'KJ002', '2026-11-02 10:40:00', 'Menunggu'),
('RS003', 'KJ003', '2026-11-03 22:00:00', 'Batal');

INSERT INTO detail_resep (id_resep, kode_obat, jumlah_obat, aturan_pakai, harga_saat_resep) VALUES
('RS001', 'OB01', 2, '3x1 tablet sesudah makan', 10000.00),
('RS001', 'OB03', 5, '1 sachet tiap kali diare/mual', 5000.00),
('RS002', 'OB01', 1, '3x1 tablet bila demam', 10000.00),
('RS003', 'OB02', 1, '3x1 kapsul habis', 25000.00);

-- UPDATE Bersyarat: Kenaikan tarif master kamar KM101 (tidak mengubah tarif_saat_inap pada RI001)
UPDATE kamar
SET tarif_harian = 550000.00,
    status_kamar = 'Tersedia'
WHERE kode_kamar = 'KM101';

-- DELETE Bersyarat: Menghapus rincian resep yang berstatus 'Batal'
DELETE FROM detail_resep
WHERE id_resep IN (SELECT id_resep FROM resep WHERE status_resep = 'Batal');

-- SELECT 1: Menampilkan daftar kunjungan IGD beserta nama pasien dan dokter diurutkan terbaru
SELECT k.id_kunjungan, k.tanggal_kunjungan, p.no_rm, p.nama_pasien, d.nama_dokter, k.diagnosis
FROM kunjungan k
JOIN pasien_identitas p ON k.no_rm = p.no_rm
JOIN dokter d ON k.id_dokter = d.id_dokter
WHERE k.unit_layanan = 'IGD'
ORDER BY k.tanggal_kunjungan DESC;

-- SELECT 2: Menampilkan obat dengan stok di bawah 60 unit untuk kebutuhan pengadaan farmasi
SELECT kode_obat, nama_obat, satuan, stok, harga_satuan
FROM obat
WHERE stok < 60
ORDER BY stok ASC;


-- ----------------------------------------------------------------------------
-- BAGIAN 3: DCL (GRANT & REVOKE UNTUK PEMISAHAN HAK AKSES DATA MEDIS)
-- ----------------------------------------------------------------------------
CREATE USER IF NOT EXISTS 'petugas_daftar'@'localhost' IDENTIFIED BY 'DaftarRS2026!';
CREATE USER IF NOT EXISTS 'petugas_farmasi'@'localhost' IDENTIFIED BY 'FarmasiRS2026!';

-- Petugas pendaftaran diberi hak kelola identitas pasien, pendaftaran kunjungan, dan baca master dokter/kamar
GRANT SELECT, INSERT, UPDATE ON db_rs_kelompok3.pasien_identitas TO 'petugas_daftar'@'localhost';
GRANT SELECT, INSERT ON db_rs_kelompok3.kunjungan TO 'petugas_daftar'@'localhost';
GRANT SELECT ON db_rs_kelompok3.dokter TO 'petugas_daftar'@'localhost';
GRANT SELECT ON db_rs_kelompok3.kamar TO 'petugas_daftar'@'localhost';

-- Contoh GRANT lalu REVOKE eksplisit pada tabel sensitif pasien_klinis
-- Alasan: Petugas administrasi pendaftaran tidak berwenang melihat riwayat penyakit/alergi medis pasien
GRANT SELECT ON db_rs_kelompok3.pasien_klinis TO 'petugas_daftar'@'localhost';
REVOKE SELECT ON db_rs_kelompok3.pasien_klinis FROM 'petugas_daftar'@'localhost';

-- Petugas farmasi diberi hak baca resep dan pembaruan stok obat
GRANT SELECT, UPDATE ON db_rs_kelompok3.obat TO 'petugas_farmasi'@'localhost';
GRANT SELECT, UPDATE ON db_rs_kelompok3.resep TO 'petugas_farmasi'@'localhost';
GRANT SELECT ON db_rs_kelompok3.detail_resep TO 'petugas_farmasi'@'localhost';
FLUSH PRIVILEGES;


-- ----------------------------------------------------------------------------
-- BAGIAN 4: STORED PROCEDURE TRANSAKSI AMAN (PENCEGAHAN KONKURENSI STOK OBAT)
-- ----------------------------------------------------------------------------
DELIMITER //

CREATE PROCEDURE sp_proses_pengurangan_stok(
    IN p_id_resep VARCHAR(15),
    IN p_kode_obat VARCHAR(10),
    IN p_jumlah INT,
    IN p_simulasi_batal BOOLEAN
)
BEGIN
    DECLARE v_stok_sekarang INT;

    -- Handler otomatis ROLLBACK jika terjadi error SQL atau constraint CHECK (stok >= 0) dilanggar
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;
    START TRANSACTION;

    -- Mengunci baris obat secara eksklusif (X-Lock) hingga COMMIT/ROLLBACK
    SELECT stok INTO v_stok_sekarang
    FROM obat
    WHERE kode_obat = p_kode_obat
    FOR UPDATE;

    IF v_stok_sekarang < p_jumlah THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Transaksi dibatalkan: Stok obat tidak mencukupi.';
    END IF;

    UPDATE obat
    SET stok = stok - p_jumlah
    WHERE kode_obat = p_kode_obat;

    IF p_simulasi_batal = TRUE THEN
        -- Simulasi skenario Transaksi T1 batal (ROLLBACK)
        ROLLBACK;
    ELSE
        UPDATE resep
        SET status_resep = 'Selesai'
        WHERE id_resep = p_id_resep;
        COMMIT;
    END IF;
END //

DELIMITER ;