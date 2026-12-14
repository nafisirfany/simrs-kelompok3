import { Router } from 'express';
import { authenticateRole, requireRoles } from '../middleware/rbac.js';
import { listRoles, switchRole, getCurrentSession } from '../controllers/authController.js';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import {
  listPasien,
  checkNik,
  createPasien,
  updatePasien,
  getPasienKlinis,
  upsertPasienKlinis,
} from '../controllers/pasienController.js';
import {
  listDokter,
  createDokter,
  listKamar,
  createKamar,
  updateKamarTarif,
  listObat,
  createObat,
  updateObat,
} from '../controllers/masterController.js';
import {
  listKunjungan,
  createKunjungan,
  updateDiagnosis,
} from '../controllers/kunjunganController.js';
import {
  listRawatInap,
  checkinRawatInap,
  checkoutRawatInap,
  getTagihanRawatInap,
} from '../controllers/rawatInapController.js';
import {
  listResep,
  createResep,
  prosesResep,
  batalResep,
  simulasiKonkurensi,
} from '../controllers/farmasiController.js';
import {
  laporanKunjunganIgd,
  laporanKunjunganDokter,
  laporanAuditTarif,
  laporanPasienIgdAtauInap,
  laporanPasienBelumInap,
  laporanPasienPoliDanIgd,
} from '../controllers/laporanController.js';

const router = Router();

// Health & Auth / Role Switcher
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'SIMRS Kelompok 3 API' });
});
router.get('/auth/roles', listRoles);
router.post('/auth/switch-role', switchRole);
router.get('/auth/me', getCurrentSession);

// All operational endpoints require an active role
router.use(authenticateRole);

// Dashboard summary
router.get('/dashboard', getDashboardSummary);

// Modul 1: Pasien Identitas (P1) & Anti-Duplikasi NIK
router.get(
  '/pasien',
  requireRoles(
    ['petugas_daftar', 'dokter', 'petugas_farmasi', 'kasir_keuangan', 'admin_rs'],
    'data pasien_identitas'
  ),
  listPasien
);
router.get(
  '/pasien/check-nik/:nik',
  requireRoles(['petugas_daftar', 'admin_rs'], 'validasi NIK pasien_identitas'),
  checkNik
);
router.post(
  '/pasien',
  requireRoles(['petugas_daftar', 'admin_rs'], 'pendaftaran pasien_identitas'),
  createPasien
);
router.put(
  '/pasien/:no_rm',
  requireRoles(['petugas_daftar', 'admin_rs'], 'perubahan pasien_identitas'),
  updatePasien
);

// Fragmen Vertikal P2: Data Klinis Sensitif (Dilarang untuk petugas_daftar, farmasi, kasir)
router.get(
  '/pasien/:no_rm/klinis',
  requireRoles(['dokter', 'admin_rs'], 'tabel sensitif pasien_klinis'),
  getPasienKlinis
);
router.put(
  '/pasien/:no_rm/klinis',
  requireRoles(['dokter', 'admin_rs'], 'tabel sensitif pasien_klinis'),
  upsertPasienKlinis
);

// Master Data: Dokter, Kamar, Obat
router.get(
  '/dokter',
  requireRoles(['petugas_daftar', 'dokter', 'admin_rs'], 'data dokter'),
  listDokter
);
router.post('/dokter', requireRoles(['admin_rs'], 'master dokter'), createDokter);

router.get(
  '/kamar',
  requireRoles(['petugas_daftar', 'dokter', 'kasir_keuangan', 'admin_rs'], 'data kamar'),
  listKamar
);
router.post('/kamar', requireRoles(['admin_rs'], 'master kamar'), createKamar);
router.put(
  '/kamar/:kode_kamar/tarif',
  requireRoles(['admin_rs'], 'perubahan tarif master kamar'),
  updateKamarTarif
);

router.get(
  '/obat',
  requireRoles(['dokter', 'petugas_farmasi', 'admin_rs'], 'data obat'),
  listObat
);
router.post('/obat', requireRoles(['petugas_farmasi', 'admin_rs'], 'master obat'), createObat);
router.put(
  '/obat/:kode_obat',
  requireRoles(['petugas_farmasi', 'admin_rs'], 'perubahan data obat'),
  updateObat
);

// Modul 2: Kunjungan (Fragmentasi Horizontal per unit_layanan)
router.get(
  '/kunjungan',
  requireRoles(['petugas_daftar', 'dokter', 'petugas_farmasi', 'admin_rs'], 'data kunjungan'),
  listKunjungan
);
router.post(
  '/kunjungan',
  requireRoles(['petugas_daftar', 'admin_rs'], 'registrasi kunjungan'),
  createKunjungan
);
router.patch(
  '/kunjungan/:id_kunjungan/diagnosis',
  requireRoles(['dokter', 'admin_rs'], 'diagnosis kunjungan'),
  updateDiagnosis
);

// Modul 3: Rawat Inap & Kasir (Isolasi Tarif Historis & Check-out)
router.get(
  '/rawat-inap',
  requireRoles(['dokter', 'kasir_keuangan', 'admin_rs'], 'data rawat_inap'),
  listRawatInap
);
router.post(
  '/rawat-inap/checkin',
  requireRoles(['dokter', 'admin_rs'], 'check-in rawat_inap'),
  checkinRawatInap
);
router.post(
  '/rawat-inap/checkout',
  requireRoles(['kasir_keuangan', 'admin_rs'], 'check-out & tagihan rawat_inap'),
  checkoutRawatInap
);
router.get(
  '/rawat-inap/:id_rawat_inap/tagihan',
  requireRoles(['dokter', 'kasir_keuangan', 'admin_rs'], 'rincian tagihan rawat_inap'),
  getTagihanRawatInap
);

// Modul 4: Farmasi, Resep & Simulasi Konkurensi
router.get(
  '/resep',
  requireRoles(['dokter', 'petugas_farmasi', 'kasir_keuangan', 'admin_rs'], 'data resep & detail_resep'),
  listResep
);
router.post(
  '/resep',
  requireRoles(['dokter', 'admin_rs'], 'pembuatan resep & detail_resep'),
  createResep
);
router.post(
  '/resep/:id_resep/proses',
  requireRoles(['petugas_farmasi', 'admin_rs'], 'pemrosesan resep & pengurangan stok'),
  prosesResep
);
router.post(
  '/resep/:id_resep/batal',
  requireRoles(['petugas_farmasi', 'dokter', 'admin_rs'], 'pembatalan resep'),
  batalResep
);
router.post(
  '/simulasi-konkurensi',
  requireRoles(['petugas_farmasi', 'admin_rs'], 'simulasi konkurensi stok obat'),
  simulasiKonkurensi
);

// Modul 5: 6 Laporan Analitik (Aljabar Relasional)
router.get(
  '/laporan/kunjungan-igd',
  requireRoles(['admin_rs'], 'laporan analitik kunjungan IGD'),
  laporanKunjunganIgd
);
router.get(
  '/laporan/kunjungan-dokter',
  requireRoles(['admin_rs'], 'laporan analitik kunjungan & dokter'),
  laporanKunjunganDokter
);
router.get(
  '/laporan/audit-tarif',
  requireRoles(['admin_rs'], 'laporan audit tarif rawat inap'),
  laporanAuditTarif
);
router.get(
  '/laporan/pasien-igd-atau-inap',
  requireRoles(['admin_rs'], 'laporan UNION pasien IGD atau Rawat Inap'),
  laporanPasienIgdAtauInap
);
router.get(
  '/laporan/pasien-belum-inap',
  requireRoles(['admin_rs'], 'laporan Set Difference pasien belum rawat inap'),
  laporanPasienBelumInap
);
router.get(
  '/laporan/pasien-poli-dan-igd',
  requireRoles(['admin_rs'], 'laporan INTERSECT pasien Poliklinik dan IGD'),
  laporanPasienPoliDanIgd
);

export default router;
