import db from '../config/db.js';
import { generateNextId } from '../utils/idGenerator.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function listResep(_req, res, next) {
  try {
    const resepRows = await db.query(
      `SELECT r.id_resep, r.id_kunjungan, r.tanggal_resep, r.status_resep,
              k.no_rm, k.unit_layanan, p.nama_pasien, d.nama_dokter
       FROM resep r
       JOIN kunjungan k ON r.id_kunjungan = k.id_kunjungan
       JOIN pasien_identitas p ON k.no_rm = p.no_rm
       JOIN dokter d ON k.id_dokter = d.id_dokter
       ORDER BY r.tanggal_resep DESC`
    );

    const detailRows = await db.query(
      `SELECT dr.id_resep, dr.kode_obat, o.nama_obat, o.satuan, o.stok AS stok_saat_ini,
              dr.jumlah_obat, dr.aturan_pakai, dr.harga_saat_resep,
              (dr.jumlah_obat * dr.harga_saat_resep) AS subtotal
       FROM detail_resep dr
       JOIN obat o ON dr.kode_obat = o.kode_obat
       ORDER BY dr.id_resep ASC, dr.kode_obat ASC`
    );

    const detailsByResep = new Map();
    for (const item of detailRows) {
      if (!detailsByResep.has(item.id_resep)) {
        detailsByResep.set(item.id_resep, []);
      }
      detailsByResep.get(item.id_resep).push(item);
    }

    const data = resepRows.map((r) => {
      const items = detailsByResep.get(r.id_resep) || [];
      const total_biaya_resep = items.reduce((acc, it) => acc + Number(it.subtotal), 0);
      return { ...r, items, total_biaya_resep };
    });

    return res.json({ data });
  } catch (err) {
    return next(err);
  }
}

export async function createResep(req, res, next) {
  const { id_resep, id_kunjungan, items } = req.body || {};

  if (!id_kunjungan || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'id_kunjungan dan minimal 1 item obat wajib diisi.',
    });
  }

  for (const item of items) {
    if (!item.kode_obat || !(Number(item.jumlah_obat) > 0) || !item.aturan_pakai) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Setiap item resep wajib memiliki kode_obat, jumlah_obat > 0, dan aturan_pakai.',
      });
    }
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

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

    const assignedId = id_resep
      ? String(id_resep).trim().toUpperCase()
      : await generateNextId(connection, 'resep', 'id_resep', 'RS', 3);

    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

    await connection.query(
      `INSERT INTO resep (id_resep, id_kunjungan, tanggal_resep, status_resep)
       VALUES (?, ?, ?, 'Menunggu')`,
      [assignedId, id_kunjungan, nowStr]
    );

    for (const item of items) {
      const [obatRows] = await connection.query(
        'SELECT kode_obat, harga_satuan FROM obat WHERE kode_obat = ?',
        [item.kode_obat]
      );
      if (obatRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          error: 'NOT_FOUND',
          message: `Obat ${item.kode_obat} tidak ditemukan.`,
        });
      }

      // Lock historical price into detail_resep.harga_saat_resep
      await connection.query(
        `INSERT INTO detail_resep (id_resep, kode_obat, jumlah_obat, aturan_pakai, harga_saat_resep)
         VALUES (?, ?, ?, ?, ?)`,
        [
          assignedId,
          item.kode_obat,
          Number(item.jumlah_obat),
          String(item.aturan_pakai).trim(),
          Number(obatRows[0].harga_satuan),
        ]
      );
    }

    await connection.commit();

    return res.status(201).json({
      message: `Resep ${assignedId} berhasil dibuat dengan status Menunggu.`,
      data: { id_resep: assignedId, id_kunjungan, tanggal_resep: nowStr, status_resep: 'Menunggu' },
    });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'DUPLICATE_ENTRY',
        message: 'Terdapat duplikasi kode_obat pada satu resep yang sama.',
      });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function prosesResep(req, res, next) {
  const { id_resep } = req.params;
  const connection = await db.getConnection();

  try {
    await connection.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.query('START TRANSACTION');

    const [resepRows] = await connection.query(
      'SELECT id_resep, status_resep FROM resep WHERE id_resep = ? FOR UPDATE',
      [id_resep]
    );

    if (resepRows.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ error: 'NOT_FOUND', message: `Resep ${id_resep} tidak ditemukan.` });
    }

    const resep = resepRows[0];
    if (!['Menunggu', 'Diproses'].includes(resep.status_resep)) {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        error: 'INVALID_STATUS',
        message: `Resep ${id_resep} berstatus '${resep.status_resep}' dan tidak dapat diproses ulang.`,
      });
    }

    const [details] = await connection.query(
      'SELECT kode_obat, jumlah_obat FROM detail_resep WHERE id_resep = ? ORDER BY kode_obat ASC',
      [id_resep]
    );

    if (details.length === 0) {
      await connection.query('ROLLBACK');
      return res.status(400).json({
        error: 'EMPTY_PRESCRIPTION',
        message: `Resep ${id_resep} tidak memiliki rincian item obat.`,
      });
    }

    const deductions = [];
    for (const item of details) {
      // Acquire exclusive X-Lock on the obat row
      const [obatRows] = await connection.query(
        'SELECT kode_obat, nama_obat, stok FROM obat WHERE kode_obat = ? FOR UPDATE',
        [item.kode_obat]
      );

      if (obatRows.length === 0) {
        await connection.query('ROLLBACK');
        return res.status(404).json({
          error: 'NOT_FOUND',
          message: `Obat ${item.kode_obat} tidak ditemukan.`,
        });
      }

      const obat = obatRows[0];
      if (Number(obat.stok) < Number(item.jumlah_obat)) {
        await connection.query('ROLLBACK');
        return res.status(409).json({
          error: 'INSUFFICIENT_STOCK',
          message: `Transaksi dibatalkan (ROLLBACK): Stok ${obat.nama_obat} (${obat.kode_obat}) tersisa ${obat.stok}, tidak mencukupi permintaan ${item.jumlah_obat}.`,
        });
      }

      await connection.query('UPDATE obat SET stok = stok - ? WHERE kode_obat = ?', [
        item.jumlah_obat,
        item.kode_obat,
      ]);

      deductions.push({
        kode_obat: item.kode_obat,
        nama_obat: obat.nama_obat,
        stok_sebelum: Number(obat.stok),
        dikurangi: Number(item.jumlah_obat),
        stok_sesudah: Number(obat.stok) - Number(item.jumlah_obat),
      });
    }

    await connection.query("UPDATE resep SET status_resep = 'Selesai' WHERE id_resep = ?", [
      id_resep,
    ]);

    await connection.query('COMMIT');

    return res.json({
      message: `Resep ${id_resep} berhasil diproses atomik (COMMIT). Stok obat telah diperbarui dengan SELECT ... FOR UPDATE.`,
      id_resep,
      status_resep: 'Selesai',
      deductions,
    });
  } catch (err) {
    try {
      await connection.query('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function batalResep(req, res, next) {
  const { id_resep } = req.params;
  try {
    const rows = await db.query('SELECT id_resep, status_resep FROM resep WHERE id_resep = ?', [
      id_resep,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Resep tidak ditemukan.' });
    }
    if (rows[0].status_resep === 'Selesai') {
      return res.status(409).json({
        error: 'INVALID_STATUS',
        message: 'Resep yang sudah Selesai tidak dapat dibatalkan.',
      });
    }
    await db.query("UPDATE resep SET status_resep = 'Batal' WHERE id_resep = ?", [id_resep]);
    return res.json({ message: `Resep ${id_resep} dibatalkan.`, status_resep: 'Batal' });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/simulasi-konkurensi
 * Runs two parallel transactions on two separate DB connections:
 * - T1: subtracts 10 units with FOR UPDATE lock, holds lock briefly, then ROLLBACKs.
 * - T2: starts concurrently, waits on X-lock, subtracts 5 units, then COMMITs.
 * Proves zero dirty read and zero lost update.
 */
export async function simulasiKonkurensi(req, res, next) {
  const kodeObat = String(req.body?.kode_obat || 'OB01').trim().toUpperCase();
  const t1Qty = Number(req.body?.t1_qty || 10);
  const t2Qty = Number(req.body?.t2_qty || 5);

  if (!(t1Qty > 0) || !(t2Qty > 0)) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 't1_qty dan t2_qty harus bernilai positif.',
    });
  }

  let conn1;
  let conn2;
  const timeline = [];
  const t0 = Date.now();
  const mark = (tx, event, detail) => {
    timeline.push({
      waktu_ms: Date.now() - t0,
      transaksi: tx,
      event,
      detail,
    });
  };

  try {
    const initialRows = await db.query(
      'SELECT kode_obat, nama_obat, satuan, stok FROM obat WHERE kode_obat = ?',
      [kodeObat]
    );
    if (initialRows.length === 0) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: `Obat ${kodeObat} tidak ditemukan.`,
      });
    }

    const obatAwal = initialRows[0];
    const stokAwal = Number(obatAwal.stok);

    if (stokAwal < Math.max(t1Qty, t2Qty)) {
      return res.status(409).json({
        error: 'INSUFFICIENT_STOCK_FOR_SIMULATION',
        message: `Stok ${kodeObat} saat ini ${stokAwal}. Dibutuhkan minimal ${Math.max(t1Qty, t2Qty)} untuk simulasi T1 (${t1Qty}) dan T2 (${t2Qty}).`,
      });
    }

    conn1 = await db.getConnection();
    conn2 = await db.getConnection();

    const runT1 = async () => {
      await conn1.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await conn1.query('START TRANSACTION');
      mark('T1', 'START TRANSACTION', 'Isolasi REPEATABLE READ dimulai.');

      const [[row]] = await conn1.query(
        'SELECT stok FROM obat WHERE kode_obat = ? FOR UPDATE',
        [kodeObat]
      );
      const t1Read = Number(row.stok);
      mark(
        'T1',
        'SELECT ... FOR UPDATE',
        `Mengunci baris ${kodeObat} (X-Lock). Stok terbaca = ${t1Read}.`
      );

      await conn1.query('UPDATE obat SET stok = stok - ? WHERE kode_obat = ?', [t1Qty, kodeObat]);
      const t1Uncommitted = t1Read - t1Qty;
      mark(
        'T1',
        `UPDATE stok = stok - ${t1Qty}`,
        `Perubahan sementara (uncommitted) = ${t1Uncommitted}. Menahan lock 350ms...`
      );

      await sleep(350);

      await conn1.query('ROLLBACK');
      mark(
        'T1',
        'ROLLBACK',
        `Transaksi T1 dibatalkan. Perubahan -${t1Qty} dikembalikan utuh ke ${t1Read} & X-Lock dilepas.`
      );

      return {
        stok_terbaca: t1Read,
        stok_uncommitted: t1Uncommitted,
        aksi_akhir: 'ROLLBACK',
      };
    };

    const runT2 = async () => {
      // Slight stagger so T1 acquires X-Lock first and T2 demonstrates blocking wait
      await sleep(80);
      await conn2.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await conn2.query('START TRANSACTION');
      mark(
        'T2',
        'START TRANSACTION',
        `Mencoba mengunci baris ${kodeObat} dengan SELECT ... FOR UPDATE (menunggu T1 melepas X-Lock)...`
      );

      const [[row]] = await conn2.query(
        'SELECT stok FROM obat WHERE kode_obat = ? FOR UPDATE',
        [kodeObat]
      );
      const t2Read = Number(row.stok);
      mark(
        'T2',
        'SELECT ... FOR UPDATE (Acquired)',
        `Lock diperoleh setelah T1 ROLLBACK. Stok terbaca = ${t2Read} (bukan ${stokAwal - t1Qty}, bebas Dirty Read!).`
      );

      if (t2Read < t2Qty) {
        await conn2.query('ROLLBACK');
        throw new Error(`Stok tidak cukup pada T2 (${t2Read} < ${t2Qty})`);
      }

      await conn2.query('UPDATE obat SET stok = stok - ? WHERE kode_obat = ?', [t2Qty, kodeObat]);
      const t2After = t2Read - t2Qty;
      mark('T2', `UPDATE stok = stok - ${t2Qty}`, `Stok menjadi ${t2After}.`);

      await conn2.query('COMMIT');
      mark('T2', 'COMMIT', `Transaksi T2 berhasil disimpan permanen. Stok akhir = ${t2After}.`);

      return {
        stok_terbaca: t2Read,
        stok_setelah_update: t2After,
        aksi_akhir: 'COMMIT',
      };
    };

    const [t1Result, t2Result] = await Promise.all([runT1(), runT2()]);

    const [finalRows] = await db
      .getPool()
      .query('SELECT kode_obat, nama_obat, stok FROM obat WHERE kode_obat = ?', [kodeObat]);
    const stokAkhir = Number(finalRows[0].stok);
    const expectedStokAkhir = stokAwal - t2Qty;

    timeline.sort((a, b) => a.waktu_ms - b.waktu_ms);

    return res.json({
      message: 'Simulasi konkurensi paralel T1 (ROLLBACK) vs T2 (COMMIT) selesai.',
      kode_obat: kodeObat,
      nama_obat: obatAwal.nama_obat,
      stok_awal: stokAwal,
      t1: {
        pengurangan_dicoba: t1Qty,
        ...t1Result,
      },
      t2: {
        pengurangan_disimpan: t2Qty,
        ...t2Result,
      },
      stok_akhir: stokAkhir,
      expected_stok_akhir: expectedStokAkhir,
      integritas_terjaga: {
        no_dirty_read: t2Result.stok_terbaca === stokAwal,
        no_lost_update: stokAkhir === expectedStokAkhir,
        valid: stokAkhir === expectedStokAkhir && t2Result.stok_terbaca === stokAwal,
      },
      timeline,
    });
  } catch (err) {
    if (conn1) {
      try {
        await conn1.query('ROLLBACK');
      } catch {
        // ignore
      }
    }
    if (conn2) {
      try {
        await conn2.query('ROLLBACK');
      } catch {
        // ignore
      }
    }
    return next(err);
  } finally {
    if (conn1) conn1.release();
    if (conn2) conn2.release();
  }
}
