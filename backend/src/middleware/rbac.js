export const ROLES = {
  petugas_daftar: {
    id: 'petugas_daftar',
    label: 'Petugas Pendaftaran',
    shortDesc: 'Pendaftaran Pasien & Registrasi Kunjungan',
    allowedTables: ['pasien_identitas (CRUD)', 'kunjungan (CR)', 'dokter (R)', 'kamar (R)'],
    forbiddenTables: ['pasien_klinis', 'resep', 'detail_resep', 'rawat_inap (billing)', 'laporan_analitik'],
    permissions: {
      viewDashboard: true,
      pendaftaran: true,
      viewKunjungan: true,
      createKunjungan: true,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: false,
      checkinRawatInap: false,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: false,
      createResep: false,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  dokter: {
    id: 'dokter',
    label: 'Dokter',
    shortDesc: 'Rekam Medis Klinis, Diagnosis & Peresepan',
    allowedTables: [
      'pasien_identitas (R)',
      'pasien_klinis (CRUD)',
      'kunjungan (R/U diagnosis)',
      'rawat_inap (CR)',
      'resep & detail_resep (CR)',
    ],
    forbiddenTables: ['kasir_checkout', 'ubah_tarif_kamar', 'hapus_stok_obat'],
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: true,
      createKunjungan: false,
      editDiagnosis: true,
      viewPasienKlinis: true,
      editPasienKlinis: true,
      viewRawatInap: true,
      checkinRawatInap: true,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: true,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  petugas_farmasi: {
    id: 'petugas_farmasi',
    label: 'Petugas Farmasi',
    shortDesc: 'Master Obat, Proses Resep & Konkurensi Stok',
    allowedTables: [
      'obat (CRUD)',
      'resep (R/U status)',
      'detail_resep (R)',
      'kunjungan & pasien_identitas (R terbatas: no_rm, nama_pasien)',
    ],
    forbiddenTables: ['pasien_klinis', 'pasien_identitas (CRUD)', 'rawat_inap'],
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: true,
      createKunjungan: false,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: false,
      checkinRawatInap: false,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: false,
      processResep: true,
      manageObat: true,
      simulasiKonkurensi: true,
      viewLaporan: false,
    },
  },
  kasir_keuangan: {
    id: 'kasir_keuangan',
    label: 'Kasir / Keuangan',
    shortDesc: 'Check-Out Rawat Inap & Tagihan Final',
    allowedTables: [
      'rawat_inap (R/U tanggal_keluar)',
      'kamar (R)',
      'resep & detail_resep (R)',
      'pasien_identitas (R)',
    ],
    forbiddenTables: ['pasien_klinis', 'create_resep', 'ubah_stok_obat'],
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: false,
      createKunjungan: false,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: true,
      checkinRawatInap: false,
      checkoutRawatInap: true,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: false,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  admin_rs: {
    id: 'admin_rs',
    label: 'Manajemen / Admin RS',
    shortDesc: 'Akses Penuh Operasional, Master Data & Laporan',
    allowedTables: ['Semua 9 Tabel SIMRS (Full Access)', '6 Laporan Aljabar Relasional'],
    forbiddenTables: [],
    permissions: {
      viewDashboard: true,
      pendaftaran: true,
      viewKunjungan: true,
      createKunjungan: true,
      editDiagnosis: true,
      viewPasienKlinis: true,
      editPasienKlinis: true,
      viewRawatInap: true,
      checkinRawatInap: true,
      checkoutRawatInap: true,
      manageMasterKamar: true,
      manageMasterDokter: true,
      viewResep: true,
      createResep: true,
      processResep: true,
      manageObat: true,
      simulasiKonkurensi: true,
      viewLaporan: true,
    },
  },
};

export function extractRoleFromRequest(req) {
  const headerRole = req.headers['x-user-role'];
  if (typeof headerRole === 'string' && headerRole.trim()) {
    return headerRole.trim();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
      if (decoded && decoded.role) {
        return decoded.role;
      }
    } catch {
      if (ROLES[token]) {
        return token;
      }
    }
  }

  return null;
}

/**
 * Attaches req.user based on x-user-role header or Bearer token.
 * Defaults to admin_rs only if no header/token is supplied? No — require explicit role or default safely,
 * wait: let's return 401 if role header is missing or invalid so RBAC is truly enforced.
 */
export function authenticateRole(req, res, next) {
  const roleKey = extractRoleFromRequest(req);
  if (!roleKey) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Header x-user-role atau Bearer token peran pengguna wajib disertakan.',
    });
  }

  const roleConfig = ROLES[roleKey];
  if (!roleConfig) {
    return res.status(403).json({
      error: 'INVALID_ROLE',
      message: `Peran '${roleKey}' tidak dikenali oleh sistem RBAC SIMRS.`,
    });
  }

  req.user = {
    role: roleConfig.id,
    label: roleConfig.label,
    permissions: roleConfig.permissions,
  };
  return next();
}

/**
 * Enforces RBAC access control on a route.
 * Explicitly emphasizes vertical fragmentation protection when pasien_klinis or clinical routes are blocked.
 */
export function requireRoles(allowedRoles, resourceLabel = 'resource ini') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Autentikasi peran diperlukan.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      const isClinicalBlock =
        resourceLabel.includes('pasien_klinis') && req.user.role === 'petugas_daftar';
      return res.status(403).json({
        error: 'FORBIDDEN_RBAC',
        role: req.user.role,
        allowedRoles,
        message: isClinicalBlock
          ? 'Akses Ditolak (DCL/RBAC): Petugas Pendaftaran dilarang mengakses tabel sensitif pasien_klinis (pemisahan fragmen vertikal identitas vs. klinis).'
          : `Akses Ditolak (RBAC): Peran '${req.user.label}' tidak memiliki hak akses ke ${resourceLabel}.`,
      });
    }

    return next();
  };
}
