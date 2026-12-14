import db from '../config/db.js';
import { generateNextId } from '../utils/idGenerator.js';

export async function listDokter(_req, res, next) {
  try {
    const rows = await db.query(
      'SELECT id_dokter, no_str, nama_dokter, spesialisasi, no_telepon_dokter FROM dokter ORDER BY id_dokter ASC'
    );
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createDokter(req, res, next) {
  try {
    const { id_dokter, no_str, nama_dokter, spesialisasi, no_telepon_dokter } = req.body || {};
    if (!no_str || !nama_dokter || !spesialisasi || !no_telepon_dokter) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'no_str, nama_dokter, spesialisasi, dan no_telepon_dokter wajib diisi.',
      });
    }

    const pool = db.getPool();
    const assignedId = id_dokter
      ? String(id_dokter).trim().toUpperCase()
      : await generateNextId(pool, 'dokter', 'id_dokter', 'DR', 2);

    await db.query(
      `INSERT INTO dokter (id_dokter, no_str, nama_dokter, spesialisasi, no_telepon_dokter)
       VALUES (?, ?, ?, ?, ?)`,
      [assignedId, no_str.trim(), nama_dokter.trim(), spesialisasi.trim(), no_telepon_dokter.trim()]
    );

    const rows = await db.query(
      'SELECT id_dokter, no_str, nama_dokter, spesialisasi, no_telepon_dokter FROM dokter WHERE id_dokter = ?',
      [assignedId]
    );
    return res.status(201).json({ message: 'Dokter berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'DUPLICATE_ENTRY',
        message: 'ID Dokter atau No. STR sudah terdaftar.',
      });
    }
    return next(err);
  }
}

export async function listKamar(req, res, next) {
  try {
    const { status_kamar } = req.query;
    let sql =
      'SELECT kode_kamar, nama_kamar, kelas_kamar, tarif_harian, status_kamar FROM kamar';
    const params = [];
    if (status_kamar) {
      sql += ' WHERE status_kamar = ?';
      params.push(status_kamar);
    }
    sql += ' ORDER BY kode_kamar ASC';
    const rows = await db.query(sql, params);
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createKamar(req, res, next) {
  try {
    const {
      kode_kamar,
      nama_kamar,
      kelas_kamar,
      tarif_harian,
      status_kamar = 'Tersedia',
    } = req.body || {};

    if (
      !kode_kamar ||
      !nama_kamar ||
      !['VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3'].includes(kelas_kamar) ||
      !(Number(tarif_harian) > 0)
    ) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'kode_kamar, nama_kamar, kelas_kamar (VIP/Kelas 1/2/3), dan tarif_harian > 0 wajib valid.',
      });
    }

    await db.query(
      `INSERT INTO kamar (kode_kamar, nama_kamar, kelas_kamar, tarif_harian, status_kamar)
       VALUES (?, ?, ?, ?, ?)`,
      [kode_kamar.trim().toUpperCase(), nama_kamar.trim(), kelas_kamar, Number(tarif_harian), status_kamar]
    );

    const rows = await db.query(
      'SELECT kode_kamar, nama_kamar, kelas_kamar, tarif_harian, status_kamar FROM kamar WHERE kode_kamar = ?',
      [kode_kamar.trim().toUpperCase()]
    );
    return res.status(201).json({ message: 'Kamar berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'DUPLICATE_ENTRY',
        message: 'Kode kamar atau nama kamar sudah terdaftar.',
      });
    }
    return next(err);
  }
}

export async function updateKamarTarif(req, res, next) {
  try {
    const { kode_kamar } = req.params;
    const { tarif_harian, status_kamar } = req.body || {};

    if (tarif_harian !== undefined && !(Number(tarif_harian) > 0)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'tarif_harian harus lebih besar dari 0.',
      });
    }

    if (status_kamar !== undefined && !['Tersedia', 'Terisi', 'Perbaikan'].includes(status_kamar)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'status_kamar harus Tersedia, Terisi, atau Perbaikan.',
      });
    }

    const existing = await db.query('SELECT * FROM kamar WHERE kode_kamar = ?', [kode_kamar]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Kamar tidak ditemukan.' });
    }

    // Only updates master kamar table; rawat_inap.tarif_saat_inap stays historically isolated
    await db.query(
      `UPDATE kamar
       SET tarif_harian = COALESCE(?, tarif_harian),
           status_kamar = COALESCE(?, status_kamar)
       WHERE kode_kamar = ?`,
      [tarif_harian !== undefined ? Number(tarif_harian) : null, status_kamar || null, kode_kamar]
    );

    const updated = await db.query(
      'SELECT kode_kamar, nama_kamar, kelas_kamar, tarif_harian, status_kamar FROM kamar WHERE kode_kamar = ?',
      [kode_kamar]
    );

    return res.json({
      message: `Master kamar ${kode_kamar} diperbarui. Nilai tarif_saat_inap pada transaksi rawat_inap historis/berjalan tetap terisolasi dan tidak berubah.`,
      data: updated[0],
    });
  } catch (err) {
    return next(err);
  }
}

export async function listObat(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    const lowStock = req.query.low_stock === 'true';

    let sql = 'SELECT kode_obat, nama_obat, satuan, harga_satuan, stok FROM obat';
    const conditions = [];
    const params = [];

    if (q) {
      conditions.push('(kode_obat LIKE ? OR nama_obat LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    if (lowStock) {
      conditions.push('stok < 60');
    }
    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }
    sql += ' ORDER BY kode_obat ASC';

    const rows = await db.query(sql, params);
    return res.json({ data: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createObat(req, res, next) {
  try {
    const { kode_obat, nama_obat, satuan, harga_satuan, stok = 0 } = req.body || {};
    if (!nama_obat || !satuan || !(Number(harga_satuan) > 0) || Number(stok) < 0) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'nama_obat, satuan, harga_satuan > 0, dan stok >= 0 wajib valid.',
      });
    }

    const pool = db.getPool();
    const assignedKode = kode_obat
      ? String(kode_obat).trim().toUpperCase()
      : await generateNextId(pool, 'obat', 'kode_obat', 'OB', 2);

    await db.query(
      `INSERT INTO obat (kode_obat, nama_obat, satuan, harga_satuan, stok)
       VALUES (?, ?, ?, ?, ?)`,
      [assignedKode, nama_obat.trim(), satuan.trim(), Number(harga_satuan), Number(stok)]
    );

    const rows = await db.query(
      'SELECT kode_obat, nama_obat, satuan, harga_satuan, stok FROM obat WHERE kode_obat = ?',
      [assignedKode]
    );
    return res.status(201).json({ message: 'Obat berhasil ditambahkan.', data: rows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'DUPLICATE_ENTRY',
        message: 'Kode obat sudah terdaftar.',
      });
    }
    return next(err);
  }
}

export async function updateObat(req, res, next) {
  try {
    const { kode_obat } = req.params;
    const { nama_obat, satuan, harga_satuan, stok } = req.body || {};

    if (harga_satuan !== undefined && !(Number(harga_satuan) > 0)) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'harga_satuan harus lebih dari 0.',
      });
    }
    if (stok !== undefined && Number(stok) < 0) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'stok tidak boleh bernilai negatif (CHECK stok >= 0).',
      });
    }

    const existing = await db.query('SELECT kode_obat FROM obat WHERE kode_obat = ?', [kode_obat]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Obat tidak ditemukan.' });
    }

    await db.query(
      `UPDATE obat
       SET nama_obat = COALESCE(?, nama_obat),
           satuan = COALESCE(?, satuan),
           harga_satuan = COALESCE(?, harga_satuan),
           stok = COALESCE(?, stok)
       WHERE kode_obat = ?`,
      [
        nama_obat || null,
        satuan || null,
        harga_satuan !== undefined ? Number(harga_satuan) : null,
        stok !== undefined ? Number(stok) : null,
        kode_obat,
      ]
    );

    const rows = await db.query(
      'SELECT kode_obat, nama_obat, satuan, harga_satuan, stok FROM obat WHERE kode_obat = ?',
      [kode_obat]
    );
    return res.json({ message: `Obat ${kode_obat} diperbarui.`, data: rows[0] });
  } catch (err) {
    return next(err);
  }
}
