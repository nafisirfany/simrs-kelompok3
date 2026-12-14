import db from '../config/db.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const [pasienCountRows, unitCountsRows, kamarStatsRows, obatLowRows, resepPendingRows] =
      await Promise.all([
        db.query('SELECT COUNT(*) AS total_pasien FROM pasien_identitas'),
        db.query(
          `SELECT unit_layanan, COUNT(*) AS jumlah
           FROM kunjungan
           GROUP BY unit_layanan`
        ),
        db.query(
          `SELECT status_kamar, COUNT(*) AS jumlah
           FROM kamar
           GROUP BY status_kamar`
        ),
        db.query(
          `SELECT kode_obat, nama_obat, satuan, stok, harga_satuan
           FROM obat
           WHERE stok < 60
           ORDER BY stok ASC`
        ),
        db.query(
          `SELECT COUNT(*) AS total_menunggu
           FROM resep
           WHERE status_resep IN ('Menunggu', 'Diproses')`
        ),
      ]);

    const unitCounts = { IGD: 0, 'Rawat Inap': 0, Poliklinik: 0 };
    for (const row of unitCountsRows) {
      unitCounts[row.unit_layanan] = Number(row.jumlah);
    }

    const kamarCounts = { Tersedia: 0, Terisi: 0, Perbaikan: 0 };
    for (const row of kamarStatsRows) {
      kamarCounts[row.status_kamar] = Number(row.jumlah);
    }

    return res.json({
      role: req.user.role,
      totalPasien: Number(pasienCountRows[0]?.total_pasien || 0),
      kunjunganPerUnit: unitCounts,
      totalKunjungan: unitCounts.IGD + unitCounts['Rawat Inap'] + unitCounts.Poliklinik,
      statusKamar: kamarCounts,
      resepMenunggu: Number(resepPendingRows[0]?.total_menunggu || 0),
      obatStokMenipis: obatLowRows,
    });
  } catch (err) {
    return next(err);
  }
}
