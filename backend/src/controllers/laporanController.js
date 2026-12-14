import db from '../config/db.js';

/**
 * Modul 5 (PRD) & Komponen D (PDF SBD 3F / PPTX SBD 9):
 * 6 Laporan Analitik Aljabar Relasional:
 * 1. Seleksi & Proyeksi (σ, π)
 * 2. Natural Join Dua Relasi (⋈)
 * 3. Theta Join dengan pembandingan bukan kesamaan (⋈_θ)
 * 4. Operasi Himpunan Union (∪)
 * 5. Set Difference (−)
 * 6. Set Intersection (∩)
 */

// 1. Seleksi & Proyeksi: Daftar kunjungan khusus unit IGD
export async function laporanKunjunganIgd(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT id_kunjungan, no_rm, id_dokter, tanggal_kunjungan, unit_layanan, keluhan_utama, diagnosis
       FROM kunjungan
       WHERE unit_layanan = 'IGD'
       ORDER BY tanggal_kunjungan DESC`
    );

    return res.json({
      id: 'kunjungan-igd',
      judul: 'Daftar Kunjungan Khusus Unit IGD (Seleksi & Proyeksi)',
      aljabar_relasional:
        "π_{id_kunjungan, no_rm, id_dokter, tanggal_kunjungan, unit_layanan, keluhan_utama, diagnosis} (σ_{unit_layanan='IGD'} (kunjungan))",
      tujuan_bisnis:
        'Memantau seluruh catatan kunjungan gawat darurat pada unit IGD secara terisolasi.',
      relasi_terlibat: ['kunjungan'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

// 2. Natural Join Dua Relasi: Daftar kunjungan lengkap dengan nama & spesialisasi dokter
export async function laporanKunjunganDokter(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT k.id_kunjungan, k.no_rm, k.tanggal_kunjungan, k.unit_layanan,
              d.id_dokter, d.nama_dokter, d.spesialisasi, k.diagnosis
       FROM kunjungan k
       NATURAL JOIN dokter d
       ORDER BY k.tanggal_kunjungan DESC`
    );

    return res.json({
      id: 'kunjungan-dokter',
      judul: 'Daftar Kunjungan Lengkap dengan Dokter & Spesialisasi (Natural Join)',
      aljabar_relasional:
        'π_{id_kunjungan, no_rm, tanggal_kunjungan, unit_layanan, id_dokter, nama_dokter, spesialisasi, diagnosis} (kunjungan ⋈ dokter)',
      tujuan_bisnis:
        'Menampilkan informasi kunjungan pasien beserta nama dan spesialisasi dokter pemeriksa yang tidak tersedia dalam satu relasi kunjungan saja.',
      relasi_terlibat: ['kunjungan', 'dokter'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

// 3. Theta Join (<): Audit selisih tarif rawat inap (tarif_saat_inap < kamar.tarif_harian)
export async function laporanAuditTarif(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT ri.id_rawat_inap, ri.id_kunjungan,
              km.kode_kamar, km.nama_kamar, km.kelas_kamar,
              ri.tanggal_masuk, ri.tanggal_keluar,
              ri.tarif_saat_inap, km.tarif_harian AS tarif_master_kamar,
              (km.tarif_harian - ri.tarif_saat_inap) AS selisih_tarif
       FROM rawat_inap ri
       JOIN kamar km
         ON ri.kode_kamar = km.kode_kamar
        AND ri.tarif_saat_inap < km.tarif_harian
       ORDER BY selisih_tarif DESC`
    );

    return res.json({
      id: 'audit-tarif',
      judul: 'Audit Selisih Tarif Rawat Inap (Theta Join <)',
      aljabar_relasional:
        'π_{id_rawat_inap, id_kunjungan, kode_kamar, nama_kamar, kelas_kamar, tarif_saat_inap, tarif_harian} (rawat_inap ⋈_{rawat_inap.kode_kamar = kamar.kode_kamar ∧ rawat_inap.tarif_saat_inap < kamar.tarif_harian} kamar)',
      tujuan_bisnis:
        'Mengaudit transaksi rawat inap yang tarif historisnya lebih rendah dibandingkan tarif master kamar terbaru akibat kenaikan tarif.',
      relasi_terlibat: ['rawat_inap', 'kamar'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

// 4. Union (∪): Gabungan unik pasien yang pernah dilayani di IGD atau Rawat Inap
export async function laporanPasienIgdAtauInap(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT p.no_rm, p.nik, p.nama_pasien, p.jenis_kelamin
       FROM kunjungan k
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       WHERE k.unit_layanan = 'IGD'
       UNION
       SELECT p.no_rm, p.nik, p.nama_pasien, p.jenis_kelamin
       FROM kunjungan k
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       WHERE k.unit_layanan = 'Rawat Inap'
       ORDER BY no_rm ASC`
    );

    return res.json({
      id: 'pasien-igd-atau-inap',
      judul: 'Gabungan Pasien Layanan IGD atau Rawat Inap (Union)',
      aljabar_relasional:
        "π_{no_rm, nik, nama_pasien, jenis_kelamin} (σ_{unit_layanan='IGD'} (kunjungan ⋈ pasien_identitas)) ∪ π_{no_rm, nik, nama_pasien, jenis_kelamin} (σ_{unit_layanan='Rawat Inap'} (kunjungan ⋈ pasien_identitas))",
      tujuan_bisnis:
        'Mendapatkan himpunan unik pasien yang pernah menerima layanan kegawatdaruratan (IGD) maupun perawatan inap.',
      relasi_terlibat: ['kunjungan', 'pasien_identitas'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

// 5. Set Difference (−): Pasien terdaftar yang belum pernah Rawat Inap
export async function laporanPasienBelumInap(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT p.no_rm, p.nik, p.nama_pasien, p.tanggal_lahir, p.jenis_kelamin, p.no_telepon
       FROM pasien_identitas p
       LEFT JOIN (
         SELECT DISTINCT k.no_rm
         FROM kunjungan k
         WHERE k.unit_layanan = 'Rawat Inap'
       ) ri_pasien ON p.no_rm = ri_pasien.no_rm
       WHERE ri_pasien.no_rm IS NULL
       ORDER BY p.no_rm ASC`
    );

    return res.json({
      id: 'pasien-belum-inap',
      judul: 'Pasien Terdaftar yang Belum Pernah Rawat Inap (Set Difference)',
      aljabar_relasional:
        "π_{no_rm, nama_pasien} (pasien_identitas) − π_{no_rm, nama_pasien} (σ_{unit_layanan='Rawat Inap'} (kunjungan ⋈ pasien_identitas))",
      tujuan_bisnis:
        'Mengidentifikasi pasien terdaftar yang selama ini hanya berobat jalan/IGD dan belum pernah dirujuk ke Rawat Inap.',
      relasi_terlibat: ['pasien_identitas', 'kunjungan'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

// 6. Set Intersection (∩): Pasien yang pernah ke Poliklinik sekaligus IGD
export async function laporanPasienPoliDanIgd(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT p.no_rm, p.nik, p.nama_pasien, p.jenis_kelamin, p.no_telepon
       FROM pasien_identitas p
       INNER JOIN (
         SELECT DISTINCT no_rm FROM kunjungan WHERE unit_layanan = 'Poliklinik'
       ) poli ON p.no_rm = poli.no_rm
       INNER JOIN (
         SELECT DISTINCT no_rm FROM kunjungan WHERE unit_layanan = 'IGD'
       ) igd ON p.no_rm = igd.no_rm
       ORDER BY p.no_rm ASC`
    );

    return res.json({
      id: 'pasien-poli-dan-igd',
      judul: 'Pasien yang Pernah ke Poliklinik Sekaligus IGD (Set Intersection)',
      aljabar_relasional:
        "π_{no_rm, nama_pasien} (σ_{unit_layanan='Poliklinik'} (kunjungan ⋈ pasien_identitas)) ∩ π_{no_rm, nama_pasien} (σ_{unit_layanan='IGD'} (kunjungan ⋈ pasien_identitas))",
      tujuan_bisnis:
        'Menemukan pasien dengan riwayat kunjungan berulang pada unit Poliklinik sekaligus IGD untuk evaluasi klinis terpadu.',
      relasi_terlibat: ['kunjungan', 'pasien_identitas'],
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}
