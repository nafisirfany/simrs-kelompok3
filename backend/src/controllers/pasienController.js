import db from '../config/db.js';
import { generateNextId } from '../utils/idGenerator.js';

export async function listPasien(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    const isFarmasi = req.user.role === 'petugas_farmasi';

    const columns = isFarmasi
      ? 'no_rm, nama_pasien'
      : 'no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat';

    let sql = `SELECT ${columns} FROM pasien_identitas`;
    const params = [];

    if (q) {
      sql += isFarmasi
        ? ' WHERE no_rm LIKE ? OR nama_pasien LIKE ?'
        : ' WHERE nik LIKE ? OR nama_pasien LIKE ? OR no_rm LIKE ?';
      const pattern = `%${q}%`;
      if (isFarmasi) {
        params.push(pattern, pattern);
      } else {
        params.push(pattern, pattern, pattern);
      }
    }

    sql += ' ORDER BY no_rm ASC';
    const rows = await db.query(sql, params);
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function checkNik(req, res, next) {
  try {
    const nik = String(req.params.nik || '').trim();
    if (!nik) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'NIK wajib diisi.' });
    }

    const rows = await db.query(
      'SELECT no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, no_telepon FROM pasien_identitas WHERE nik = ?',
      [nik]
    );

    if (rows.length > 0) {
      return res.json({
        exists: true,
        message: `NIK ${nik} sudah terdaftar atas nama ${rows[0].nama_pasien} (No. RM: ${rows[0].no_rm}). Gunakan No. RM yang sudah ada agar riwayat klinis tidak terpecah.`,
        pasien: rows[0],
      });
    }

    return res.json({
      exists: false,
      message: 'NIK belum terdaftar dan dapat digunakan untuk pendaftaran baru.',
      pasien: null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createPasien(req, res, next) {
  const {
    no_rm,
    nik,
    nama_pasien,
    tanggal_lahir,
    jenis_kelamin,
    alamat,
    no_telepon,
    kontak_darurat = null,
  } = req.body || {};

  const cleanNik = String(nik || '').trim();
  if (!/^\d{16}$/.test(cleanNik)) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'NIK harus terdiri dari tepat 16 digit angka.',
    });
  }

  if (!nama_pasien || !tanggal_lahir || !['L', 'P'].includes(jenis_kelamin) || !alamat || !no_telepon) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Field nama_pasien, tanggal_lahir, jenis_kelamin (L/P), alamat, dan no_telepon wajib diisi.',
    });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    // Check duplicate NIK explicitly BEFORE inserting into pasien_identitas
    const [existing] = await connection.query(
      'SELECT no_rm, nik, nama_pasien FROM pasien_identitas WHERE nik = ? LIMIT 1',
      [cleanNik]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        error: 'DUPLICATE_NIK',
        existing_no_rm: existing[0].no_rm,
        pasien: existing[0],
        message: `Pendaftaran ditolak: NIK ${cleanNik} sudah terdaftar dengan No. RM ${existing[0].no_rm} (${existing[0].nama_pasien}).`,
      });
    }

    const assignedNoRm = no_rm
      ? String(no_rm).trim().toUpperCase()
      : await generateNextId(connection, 'pasien_identitas', 'no_rm', 'RM', 3);

    await connection.query(
      `INSERT INTO pasien_identitas
       (no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        assignedNoRm,
        cleanNik,
        String(nama_pasien).trim(),
        tanggal_lahir,
        jenis_kelamin,
        String(alamat).trim(),
        String(no_telepon).trim(),
        kontak_darurat ? String(kontak_darurat).trim() : null,
      ]
    );

    await connection.commit();

    const [created] = await connection.query(
      `SELECT no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat
       FROM pasien_identitas WHERE no_rm = ?`,
      [assignedNoRm]
    );

    return res.status(201).json({
      message: `Pasien berhasil didaftarkan dengan No. RM ${assignedNoRm}.`,
      data: created[0],
    });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'DUPLICATE_ENTRY',
        message: 'No. RM atau NIK sudah terdaftar di database.',
      });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updatePasien(req, res, next) {
  try {
    const { no_rm } = req.params;
    const { nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat } =
      req.body || {};

    const existing = await db.query('SELECT no_rm FROM pasien_identitas WHERE no_rm = ?', [no_rm]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Pasien tidak ditemukan.' });
    }

    await db.query(
      `UPDATE pasien_identitas
       SET nama_pasien = COALESCE(?, nama_pasien),
           tanggal_lahir = COALESCE(?, tanggal_lahir),
           jenis_kelamin = COALESCE(?, jenis_kelamin),
           alamat = COALESCE(?, alamat),
           no_telepon = COALESCE(?, no_telepon),
           kontak_darurat = ?
       WHERE no_rm = ?`,
      [
        nama_pasien || null,
        tanggal_lahir || null,
        jenis_kelamin || null,
        alamat || null,
        no_telepon || null,
        kontak_darurat !== undefined ? kontak_darurat : null,
        no_rm,
      ]
    );

    const updated = await db.query(
      `SELECT no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat
       FROM pasien_identitas WHERE no_rm = ?`,
      [no_rm]
    );

    return res.json({ message: 'Data identitas pasien diperbarui.', data: updated[0] });
  } catch (err) {
    return next(err);
  }
}

export async function getPasienKlinis(req, res, next) {
  try {
    const { no_rm } = req.params;
    const pasienRows = await db.query(
      'SELECT no_rm, nama_pasien, tanggal_lahir, jenis_kelamin FROM pasien_identitas WHERE no_rm = ?',
      [no_rm]
    );
    if (pasienRows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Pasien tidak ditemukan.' });
    }

    const klinisRows = await db.query(
      'SELECT no_rm, golongan_darah, riwayat_alergi, riwayat_penyakit_kronis FROM pasien_klinis WHERE no_rm = ?',
      [no_rm]
    );

    return res.json({
      pasien: pasienRows[0],
      klinis: klinisRows[0] || {
        no_rm,
        golongan_darah: '-',
        riwayat_alergi: null,
        riwayat_penyakit_kronis: null,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function upsertPasienKlinis(req, res, next) {
  try {
    const { no_rm } = req.params;
    const {
      golongan_darah = '-',
      riwayat_alergi = null,
      riwayat_penyakit_kronis = null,
    } = req.body || {};

    if (!['A', 'B', 'AB', 'O', '-'].includes(golongan_darah)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'golongan_darah harus salah satu dari A, B, AB, O, atau -.',
      });
    }

    const pasienRows = await db.query('SELECT no_rm FROM pasien_identitas WHERE no_rm = ?', [no_rm]);
    if (pasienRows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Pasien tidak ditemukan.' });
    }

    await db.query(
      `INSERT INTO pasien_klinis (no_rm, golongan_darah, riwayat_alergi, riwayat_penyakit_kronis)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         golongan_darah = VALUES(golongan_darah),
         riwayat_alergi = VALUES(riwayat_alergi),
         riwayat_penyakit_kronis = VALUES(riwayat_penyakit_kronis)`,
      [no_rm, golongan_darah, riwayat_alergi || null, riwayat_penyakit_kronis || null]
    );

    const saved = await db.query(
      'SELECT no_rm, golongan_darah, riwayat_alergi, riwayat_penyakit_kronis FROM pasien_klinis WHERE no_rm = ?',
      [no_rm]
    );

    return res.json({
      message: `Data klinis pasien ${no_rm} berhasil disimpan.`,
      data: saved[0],
    });
  } catch (err) {
    return next(err);
  }
}
