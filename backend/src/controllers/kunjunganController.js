import db from '../config/db.js';
import { generateNextId } from '../utils/idGenerator.js';

const VALID_UNITS = ['IGD', 'Rawat Inap', 'Poliklinik'];

export async function listKunjungan(req, res, next) {
  try {
    const { unit_layanan } = req.query;
    if (unit_layanan && !VALID_UNITS.includes(unit_layanan)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: `unit_layanan harus salah satu dari: ${VALID_UNITS.join(', ')}`,
      });
    }

    const isFarmasi = req.user.role === 'petugas_farmasi';
    const isClinicalAllowed = ['dokter', 'admin_rs'].includes(req.user.role);

    // Limited projection for farmasi vs operational/clinical views
    let sql = `
      SELECT
        k.id_kunjungan,
        k.no_rm,
        p.nama_pasien,
        ${isFarmasi ? '' : 'k.id_dokter, d.nama_dokter, d.spesialisasi,'}
        k.tanggal_kunjungan,
        k.unit_layanan
        ${isFarmasi ? '' : ', k.keluhan_utama, k.diagnosis'}
        ${isClinicalAllowed ? ', pk.golongan_darah, pk.riwayat_alergi, pk.riwayat_penyakit_kronis' : ''}
        , ri.id_rawat_inap
      FROM kunjungan k
      JOIN pasien_identitas p ON k.no_rm = p.no_rm
      JOIN dokter d ON k.id_dokter = d.id_dokter
      LEFT JOIN rawat_inap ri ON k.id_kunjungan = ri.id_kunjungan
      ${isClinicalAllowed ? 'LEFT JOIN pasien_klinis pk ON k.no_rm = pk.no_rm' : ''}
    `;

    const params = [];
    if (unit_layanan) {
      sql += ' WHERE k.unit_layanan = ?';
      params.push(unit_layanan);
    }

    sql += ' ORDER BY k.tanggal_kunjungan DESC';
    const rows = await db.query(sql, params);

    return res.json({
      fragmentasi_unit: unit_layanan || 'SEMUA_UNIT',
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createKunjungan(req, res, next) {
  const {
    id_kunjungan,
    no_rm,
    id_dokter,
    tanggal_kunjungan,
    unit_layanan,
    keluhan_utama,
    diagnosis = null,
  } = req.body || {};

  if (!no_rm || !id_dokter || !VALID_UNITS.includes(unit_layanan) || !keluhan_utama) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'no_rm, id_dokter, unit_layanan (IGD/Rawat Inap/Poliklinik), dan keluhan_utama wajib diisi.',
    });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [pasien] = await connection.query(
      'SELECT no_rm FROM pasien_identitas WHERE no_rm = ?',
      [no_rm]
    );
    if (pasien.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'NOT_FOUND', message: `Pasien ${no_rm} tidak ditemukan.` });
    }

    const [dokter] = await connection.query(
      'SELECT id_dokter FROM dokter WHERE id_dokter = ?',
      [id_dokter]
    );
    if (dokter.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'NOT_FOUND', message: `Dokter ${id_dokter} tidak ditemukan.` });
    }

    const assignedId = id_kunjungan
      ? String(id_kunjungan).trim().toUpperCase()
      : await generateNextId(connection, 'kunjungan', 'id_kunjungan', 'KJ', 3);

    const visitDate = tanggal_kunjungan
      ? String(tanggal_kunjungan).replace('T', ' ').slice(0, 19)
      : new Date().toISOString().slice(0, 19).replace('T', ' ');

    // Petugas daftar cannot set medical diagnosis directly if disallowed, keep null unless dokter/admin
    const safeDiagnosis = ['dokter', 'admin_rs'].includes(req.user.role) ? diagnosis : null;

    await connection.query(
      `INSERT INTO kunjungan
       (id_kunjungan, no_rm, id_dokter, tanggal_kunjungan, unit_layanan, keluhan_utama, diagnosis)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [assignedId, no_rm, id_dokter, visitDate, unit_layanan, keluhan_utama.trim(), safeDiagnosis]
    );

    await connection.commit();

    const [created] = await connection.query(
      `SELECT k.*, p.nama_pasien, d.nama_dokter, d.spesialisasi
       FROM kunjungan k
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       JOIN dokter d ON k.id_dokter = d.id_dokter
       WHERE k.id_kunjungan = ?`,
      [assignedId]
    );

    return res.status(201).json({
      message: `Kunjungan ${assignedId} berhasil didaftarkan ke unit ${unit_layanan}.`,
      data: created[0],
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updateDiagnosis(req, res, next) {
  try {
    const { id_kunjungan } = req.params;
    const { diagnosis } = req.body || {};

    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Diagnosis tidak boleh kosong.',
      });
    }

    const existing = await db.query('SELECT id_kunjungan FROM kunjungan WHERE id_kunjungan = ?', [
      id_kunjungan,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Kunjungan tidak ditemukan.' });
    }

    await db.query('UPDATE kunjungan SET diagnosis = ? WHERE id_kunjungan = ?', [
      String(diagnosis).trim(),
      id_kunjungan,
    ]);

    const updated = await db.query(
      `SELECT k.*, p.nama_pasien, d.nama_dokter, d.spesialisasi
       FROM kunjungan k
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       JOIN dokter d ON k.id_dokter = d.id_dokter
       WHERE k.id_kunjungan = ?`,
      [id_kunjungan]
    );

    return res.json({
      message: `Diagnosis kunjungan ${id_kunjungan} berhasil diperbarui.`,
      data: updated[0],
    });
  } catch (err) {
    return next(err);
  }
}
