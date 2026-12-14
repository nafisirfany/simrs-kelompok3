import db from '../config/db.js';
import { generateNextId } from '../utils/idGenerator.js';

export function calculateStayDays(tanggalMasuk, tanggalKeluar) {
  const start = new Date(String(tanggalMasuk).replace(' ', 'T'));
  const end = new Date(String(tanggalKeluar).replace(' ', 'T'));
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const diffDays = Math.floor((endDay - startDay) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

export async function listRawatInap(_req, res, next) {
  try {
    const rows = await db.query(
      `SELECT
         ri.id_rawat_inap,
         ri.id_kunjungan,
         ri.kode_kamar,
         ri.tanggal_masuk,
         ri.tanggal_keluar,
         ri.tarif_saat_inap,
         km.nama_kamar,
         km.kelas_kamar,
         km.tarif_harian AS tarif_master_sekarang,
         km.status_kamar,
         k.no_rm,
         k.unit_layanan,
         k.keluhan_utama,
         k.diagnosis,
         p.nama_pasien,
         d.nama_dokter,
         GREATEST(1, DATEDIFF(COALESCE(ri.tanggal_keluar, NOW()), ri.tanggal_masuk)) AS lama_inap,
         GREATEST(1, DATEDIFF(COALESCE(ri.tanggal_keluar, NOW()), ri.tanggal_masuk)) * ri.tarif_saat_inap AS biaya_kamar,
         COALESCE((
           SELECT SUM(dr.jumlah_obat * dr.harga_saat_resep)
           FROM resep r
           JOIN detail_resep dr ON r.id_resep = dr.id_resep
           WHERE r.id_kunjungan = ri.id_kunjungan
             AND r.status_resep != 'Batal'
         ), 0) AS biaya_obat
       FROM rawat_inap ri
       JOIN kamar km ON ri.kode_kamar = km.kode_kamar
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       JOIN dokter d ON k.id_dokter = d.id_dokter
       ORDER BY ri.tanggal_masuk DESC`
    );

    const enriched = rows.map((row) => {
      const biayaKamar = Number(row.biaya_kamar || 0);
      const biayaObat = Number(row.biaya_obat || 0);
      return {
        ...row,
        biaya_kamar: biayaKamar,
        biaya_obat: biayaObat,
        total_tagihan: biayaKamar + biayaObat,
        selisih_tarif_master: Number(row.tarif_master_sekarang) - Number(row.tarif_saat_inap),
      };
    });

    return res.json({ data: enriched });
  } catch (err) {
    return next(err);
  }
}

export async function checkinRawatInap(req, res, next) {
  const { id_rawat_inap, id_kunjungan, kode_kamar, tanggal_masuk } = req.body || {};

  if (!id_kunjungan || !kode_kamar) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'id_kunjungan dan kode_kamar wajib diisi.',
    });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // Lock kamar row exclusively to check status and copy historical tariff atomically
    const [kamarRows] = await connection.query(
      'SELECT kode_kamar, nama_kamar, tarif_harian, status_kamar FROM kamar WHERE kode_kamar = ? FOR UPDATE',
      [kode_kamar]
    );

    if (kamarRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'NOT_FOUND', message: `Kamar ${kode_kamar} tidak ditemukan.` });
    }

    const kamar = kamarRows[0];
    if (kamar.status_kamar !== 'Tersedia') {
      await connection.rollback();
      return res.status(409).json({
        error: 'KAMAR_TIDAK_TERSEDIA',
        message: `Kamar ${kamar.nama_kamar} (${kamar.kode_kamar}) berstatus '${kamar.status_kamar}' dan tidak tersedia untuk check-in.`,
      });
    }

    const [kunjunganRows] = await connection.query(
      'SELECT id_kunjungan FROM kunjungan WHERE id_kunjungan = ?',
      [id_kunjungan]
    );
    if (kunjunganRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: `Kunjungan ${id_kunjungan} tidak ditemukan.`,
      });
    }

    const [existingInap] = await connection.query(
      'SELECT id_rawat_inap FROM rawat_inap WHERE id_kunjungan = ?',
      [id_kunjungan]
    );
    if (existingInap.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        error: 'ALREADY_CHECKED_IN',
        message: `Kunjungan ${id_kunjungan} sudah tercatat dalam rawat inap (${existingInap[0].id_rawat_inap}).`,
      });
    }

    const assignedId = id_rawat_inap
      ? String(id_rawat_inap).trim().toUpperCase()
      : await generateNextId(connection, 'rawat_inap', 'id_rawat_inap', 'RI', 3);

    const masukDate = tanggal_masuk
      ? String(tanggal_masuk).replace('T', ' ').slice(0, 19)
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

    // Copy kamar.tarif_harian into rawat_inap.tarif_saat_inap
    const lockedTarif = Number(kamar.tarif_harian);

    await connection.query(
      `INSERT INTO rawat_inap
       (id_rawat_inap, id_kunjungan, kode_kamar, tanggal_masuk, tanggal_keluar, tarif_saat_inap)
       VALUES (?, ?, ?, ?, NULL, ?)`,
      [assignedId, id_kunjungan, kode_kamar, masukDate, lockedTarif]
    );

    await connection.query("UPDATE kamar SET status_kamar = 'Terisi' WHERE kode_kamar = ?", [
      kode_kamar,
    ]);

    await connection.commit();

    return res.status(201).json({
      message: `Check-in berhasil (${assignedId}). Tarif historis terkunci Rp ${lockedTarif.toLocaleString('id-ID')}/hari dan status kamar ${kode_kamar} menjadi Terisi.`,
      data: {
        id_rawat_inap: assignedId,
        id_kunjungan,
        kode_kamar,
        tanggal_masuk: masukDate,
        tanggal_keluar: null,
        tarif_saat_inap: lockedTarif,
      },
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function checkoutRawatInap(req, res, next) {
  const { id_rawat_inap, tanggal_keluar } = req.body || {};
  const targetId = id_rawat_inap || req.params.id_rawat_inap;

  if (!targetId) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'id_rawat_inap wajib diisi.',
    });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [inapRows] = await connection.query(
      `SELECT ri.*, km.nama_kamar, km.kelas_kamar, km.tarif_harian AS tarif_master_sekarang,
              k.no_rm, p.nama_pasien
       FROM rawat_inap ri
       JOIN kamar km ON ri.kode_kamar = km.kode_kamar
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       WHERE ri.id_rawat_inap = ?
       FOR UPDATE`,
      [targetId]
    );

    if (inapRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: `Data rawat inap ${targetId} tidak ditemukan.`,
      });
    }

    const inap = inapRows[0];
    if (inap.tanggal_keluar !== null) {
      await connection.rollback();
      return res.status(409).json({
        error: 'ALREADY_CHECKED_OUT',
        message: `Rawat inap ${targetId} sudah check-out pada ${inap.tanggal_keluar}.`,
      });
    }

    const keluarDate = tanggal_keluar
      ? String(tanggal_keluar).replace('T', ' ').slice(0, 19)
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

    if (new Date(keluarDate.replace(' ', 'T')) < new Date(String(inap.tanggal_masuk).replace(' ', 'T'))) {
      await connection.rollback();
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'tanggal_keluar tidak boleh lebih awal dari tanggal_masuk (chk_tanggal_inap).',
      });
    }

    await connection.query('UPDATE rawat_inap SET tanggal_keluar = ? WHERE id_rawat_inap = ?', [
      keluarDate,
      targetId,
    ]);

    await connection.query("UPDATE kamar SET status_kamar = 'Tersedia' WHERE kode_kamar = ?", [
      inap.kode_kamar,
    ]);

    const [[stayCalc]] = await connection.query(
      'SELECT GREATEST(1, DATEDIFF(?, ?)) AS lama_inap',
      [keluarDate, inap.tanggal_masuk]
    );

    const [obatRows] = await connection.query(
      `SELECT r.id_resep, r.status_resep, dr.kode_obat, o.nama_obat, dr.jumlah_obat,
              dr.harga_saat_resep, (dr.jumlah_obat * dr.harga_saat_resep) AS subtotal
       FROM resep r
       JOIN detail_resep dr ON r.id_resep = dr.id_resep
       JOIN obat o ON dr.kode_obat = o.kode_obat
       WHERE r.id_kunjungan = ? AND r.status_resep != 'Batal'`,
      [inap.id_kunjungan]
    );

    await connection.commit();

    const lamaInap = Number(stayCalc.lama_inap);
    const tarifSaatInap = Number(inap.tarif_saat_inap);
    const biayaKamar = lamaInap * tarifSaatInap;
    const biayaObat = obatRows.reduce((sum, item) => sum + Number(item.subtotal), 0);
    const totalTagihan = biayaKamar + biayaObat;

    return res.json({
      message: `Check-out ${targetId} selesai. Kamar ${inap.kode_kamar} kembali Tersedia.`,
      tagihan: {
        id_rawat_inap: inap.id_rawat_inap,
        id_kunjungan: inap.id_kunjungan,
        no_rm: inap.no_rm,
        nama_pasien: inap.nama_pasien,
        kode_kamar: inap.kode_kamar,
        nama_kamar: inap.nama_kamar,
        kelas_kamar: inap.kelas_kamar,
        tanggal_masuk: inap.tanggal_masuk,
        tanggal_keluar: keluarDate,
        lama_inap: lamaInap,
        tarif_saat_inap: tarifSaatInap,
        tarif_master_sekarang: Number(inap.tarif_master_sekarang),
        biaya_kamar: biayaKamar,
        rincian_obat: obatRows,
        biaya_obat: biayaObat,
        total_tagihan: totalTagihan,
      },
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function getTagihanRawatInap(req, res, next) {
  try {
    const { id_rawat_inap } = req.params;
    const rows = await db.query(
      `SELECT ri.*, km.nama_kamar, km.kelas_kamar, km.tarif_harian AS tarif_master_sekarang,
              k.no_rm, p.nama_pasien,
              GREATEST(1, DATEDIFF(COALESCE(ri.tanggal_keluar, NOW()), ri.tanggal_masuk)) AS lama_inap
       FROM rawat_inap ri
       JOIN kamar km ON ri.kode_kamar = km.kode_kamar
       JOIN kunjungan k ON ri.id_kunjungan = k.id_kunjungan
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       WHERE ri.id_rawat_inap = ?`,
      [id_rawat_inap]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Data rawat inap tidak ditemukan.' });
    }

    const inap = rows[0];
    const obatRows = await db.query(
      `SELECT r.id_resep, r.status_resep, dr.kode_obat, o.nama_obat, dr.jumlah_obat,
              dr.harga_saat_resep, (dr.jumlah_obat * dr.harga_saat_resep) AS subtotal
       FROM resep r
       JOIN detail_resep dr ON r.id_resep = dr.id_resep
       JOIN obat o ON dr.kode_obat = o.kode_obat
       WHERE r.id_kunjungan = ? AND r.status_resep != 'Batal'`,
      [inap.id_kunjungan]
    );

    const lamaInap = Number(inap.lama_inap);
    const tarifSaatInap = Number(inap.tarif_saat_inap);
    const biayaKamar = lamaInap * tarifSaatInap;
    const biayaObat = obatRows.reduce((sum, item) => sum + Number(item.subtotal), 0);

    return res.json({
      tagihan: {
        ...inap,
        lama_inap: lamaInap,
        tarif_saat_inap: tarifSaatInap,
        biaya_kamar: biayaKamar,
        rincian_obat: obatRows,
        biaya_obat: biayaObat,
        total_tagihan: biayaKamar + biayaObat,
      },
    });
  } catch (err) {
    return next(err);
  }
}
