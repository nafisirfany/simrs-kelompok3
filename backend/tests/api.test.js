import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { Socket } from 'node:net';
import createApp from '../src/app.js';
import db from '../src/config/db.js';
import { parseSqlStatements } from '../src/db/setupDatabase.js';
import { calculateStayDays } from '../src/controllers/rawatInapController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function invokeApp(app, { method = 'GET', url, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.originalUrl = url;

    const normalizedHeaders = {};
    for (const [k, v] of Object.entries(headers)) {
      normalizedHeaders[k.toLowerCase()] = v;
    }

    let payload = null;
    if (body !== undefined) {
      payload = JSON.stringify(body);
      normalizedHeaders['content-type'] = 'application/json';
      normalizedHeaders['content-length'] = String(Buffer.byteLength(payload));
    }
    req.headers = normalizedHeaders;

    const res = new http.ServerResponse(req);
    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      const rawText = Buffer.concat(chunks).toString('utf8');
      let parsed = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {
        parsed = rawText;
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        json: async () => parsed,
      });
      return origEnd(chunk, encoding, cb);
    };

    app.handle(req, res, reject);

    if (payload !== null) {
      req.push(payload);
    }
    req.push(null);
  });
}

test('parseSqlStatements correctly parses database.sql including stored procedure', async () => {
  const sqlPath = path.resolve(__dirname, '../../database.sql');
  const raw = await fs.readFile(sqlPath, 'utf8');
  const statements = parseSqlStatements(raw);
  assert.ok(statements.length >= 25);
  const procStmt = statements.find((s) => s.includes('CREATE PROCEDURE sp_proses_pengurangan_stok'));
  assert.ok(procStmt, 'Stored procedure sp_proses_pengurangan_stok must be parsed intact');
  assert.ok(procStmt.includes('FOR UPDATE'));
  assert.ok(procStmt.includes('ROLLBACK'));
});

test('calculateStayDays enforces minimum 1 day stay', () => {
  assert.equal(calculateStayDays('2026-11-01 10:00:00', '2026-11-01 18:00:00'), 1);
  assert.equal(calculateStayDays('2026-11-01 10:00:00', '2026-11-03 12:00:00'), 2);
});

test('RBAC & Core Business Logic API Integration (mocked MySQL pool)', async (t) => {
  // Stateful mock database reflecting exact 9 tables
  let state;
  const resetState = () => {
    state = {
      pasien_identitas: [
        {
          no_rm: 'RM001',
          nik: '3175011201900001',
          nama_pasien: 'Budi Santoso',
          tanggal_lahir: '1990-01-12',
          jenis_kelamin: 'L',
          alamat: 'Jl. Merdeka No. 10',
          no_telepon: '081234567801',
          kontak_darurat: '081234567899',
        },
      ],
      pasien_klinis: [
        {
          no_rm: 'RM001',
          golongan_darah: 'O',
          riwayat_alergi: 'Tidak ada',
          riwayat_penyakit_kronis: 'Hipertensi ringan',
        },
      ],
      kamar: [
        {
          kode_kamar: 'KM102',
          nama_kamar: 'Melati 02',
          kelas_kamar: 'Kelas 2',
          tarif_harian: 300000,
          status_kamar: 'Tersedia',
        },
      ],
      kunjungan: [
        {
          id_kunjungan: 'KJ001',
          no_rm: 'RM001',
          id_dokter: 'DR01',
          tanggal_kunjungan: '2026-11-01 08:30:00',
          unit_layanan: 'IGD',
          keluhan_utama: 'Demam tinggi',
          diagnosis: 'DBD',
        },
      ],
      dokter: [
        {
          id_dokter: 'DR01',
          no_str: 'STR-01',
          nama_dokter: 'dr. Andi Wijaya, Sp.PD',
          spesialisasi: 'Penyakit Dalam',
          no_telepon_dokter: '081311112201',
        },
      ],
      rawat_inap: [],
      obat: [{ kode_obat: 'OB01', nama_obat: 'Paracetamol 500 mg', satuan: 'Strip', harga_satuan: 10000, stok: 50 }],
      resep: [{ id_resep: 'RS002', id_kunjungan: 'KJ001', tanggal_resep: '2026-11-02 10:40:00', status_resep: 'Menunggu' }],
      detail_resep: [
        { id_resep: 'RS002', kode_obat: 'OB01', jumlah_obat: 2, aturan_pakai: '3x1', harga_saat_resep: 10000 },
      ],
    };
  };
  resetState();

  // Simple row-lock simulation for concurrent OB01 test
  let ob01Locked = false;
  const lockQueue = [];
  const acquireOb01Lock = async () => {
    if (!ob01Locked) {
      ob01Locked = true;
      return;
    }
    await new Promise((resolve) => lockQueue.push(resolve));
    ob01Locked = true;
  };
  const releaseOb01Lock = () => {
    ob01Locked = false;
    const next = lockQueue.shift();
    if (next) next();
  };

  const makeConnection = () => {
    let uncommittedObatStok = null;
    let holdsLock = false;

    const conn = {
      async beginTransaction() {},
      async commit() {
        if (uncommittedObatStok !== null) {
          state.obat[0].stok = uncommittedObatStok;
          uncommittedObatStok = null;
        }
        if (holdsLock) {
          holdsLock = false;
          releaseOb01Lock();
        }
      },
      async rollback() {
        uncommittedObatStok = null;
        if (holdsLock) {
          holdsLock = false;
          releaseOb01Lock();
        }
      },
      release() {
        if (holdsLock) {
          holdsLock = false;
          releaseOb01Lock();
        }
      },
      async query(sql, params = []) {
        const s = sql.trim();
        if (/^(SET SESSION|START TRANSACTION)/i.test(s)) return [[], []];
        if (/^COMMIT$/i.test(s)) {
          await conn.commit();
          return [[], []];
        }
        if (/^ROLLBACK$/i.test(s)) {
          await conn.rollback();
          return [[], []];
        }
        if (s.includes('FROM pasien_identitas WHERE nik = ?')) {
          return [state.pasien_identitas.filter((p) => p.nik === params[0]), []];
        }
        if (s.includes('FROM pasien_identitas WHERE no_rm = ?')) {
          return [state.pasien_identitas.filter((p) => p.no_rm === params[0]), []];
        }
        if (s.includes('SELECT no_rm AS id FROM pasien_identitas')) {
          return [[{ id: state.pasien_identitas[state.pasien_identitas.length - 1]?.no_rm }], []];
        }
        if (s.startsWith('INSERT INTO pasien_identitas')) {
          const [no_rm, nik, nama_pasien, tanggal_lahir, jenis_kelamin, alamat, no_telepon, kontak_darurat] = params;
          state.pasien_identitas.push({
            no_rm,
            nik,
            nama_pasien,
            tanggal_lahir,
            jenis_kelamin,
            alamat,
            no_telepon,
            kontak_darurat,
          });
          return [{ affectedRows: 1 }, []];
        }
        if (s.includes('FROM kamar WHERE kode_kamar = ? FOR UPDATE')) {
          return [state.kamar.filter((k) => k.kode_kamar === params[0]), []];
        }
        if (s.includes('FROM kunjungan WHERE id_kunjungan = ?')) {
          return [state.kunjungan.filter((k) => k.id_kunjungan === params[0]), []];
        }
        if (s.includes('FROM rawat_inap WHERE id_kunjungan = ?')) {
          return [state.rawat_inap.filter((r) => r.id_kunjungan === params[0]), []];
        }
        if (s.includes('SELECT id_rawat_inap AS id FROM rawat_inap')) {
          return [[], []];
        }
        if (s.startsWith('INSERT INTO rawat_inap')) {
          const [id_rawat_inap, id_kunjungan, kode_kamar, tanggal_masuk, tarif_saat_inap] = params;
          state.rawat_inap.push({
            id_rawat_inap,
            id_kunjungan,
            kode_kamar,
            tanggal_masuk,
            tanggal_keluar: null,
            tarif_saat_inap,
          });
          return [{ affectedRows: 1 }, []];
        }
        if (s.startsWith("UPDATE kamar SET status_kamar = 'Terisi'")) {
          const km = state.kamar.find((k) => k.kode_kamar === params[0]);
          if (km) km.status_kamar = 'Terisi';
          return [{ affectedRows: 1 }, []];
        }
        if (s.startsWith("UPDATE kamar SET status_kamar = 'Tersedia'")) {
          const km = state.kamar.find((k) => k.kode_kamar === params[0]);
          if (km) km.status_kamar = 'Tersedia';
          return [{ affectedRows: 1 }, []];
        }
        if (s.includes('FROM rawat_inap ri') && s.includes('FOR UPDATE')) {
          const ri = state.rawat_inap.find((r) => r.id_rawat_inap === params[0]);
          if (!ri) return [[], []];
          const km = state.kamar.find((k) => k.kode_kamar === ri.kode_kamar);
          const kj = state.kunjungan.find((k) => k.id_kunjungan === ri.id_kunjungan);
          const ps = state.pasien_identitas.find((p) => p.no_rm === kj.no_rm);
          return [
            [
              {
                ...ri,
                nama_kamar: km.nama_kamar,
                kelas_kamar: km.kelas_kamar,
                tarif_master_sekarang: km.tarif_harian,
                no_rm: ps.no_rm,
                nama_pasien: ps.nama_pasien,
              },
            ],
            [],
          ];
        }
        if (s.startsWith('UPDATE rawat_inap SET tanggal_keluar = ?')) {
          const ri = state.rawat_inap.find((r) => r.id_rawat_inap === params[1]);
          if (ri) ri.tanggal_keluar = params[0];
          return [{ affectedRows: 1 }, []];
        }
        if (s.includes('GREATEST(1, DATEDIFF(?, ?)) AS lama_inap')) {
          return [[{ lama_inap: calculateStayDays(params[1], params[0]) }], []];
        }
        if (s.includes('FROM resep r') && s.includes('JOIN detail_resep dr')) {
          const rList = state.resep.filter((r) => r.id_kunjungan === params[0] && r.status_resep !== 'Batal');
          const rows = [];
          for (const r of rList) {
            for (const d of state.detail_resep.filter((x) => x.id_resep === r.id_resep)) {
              const o = state.obat.find((x) => x.kode_obat === d.kode_obat);
              rows.push({
                id_resep: r.id_resep,
                status_resep: r.status_resep,
                kode_obat: d.kode_obat,
                nama_obat: o.nama_obat,
                jumlah_obat: d.jumlah_obat,
                harga_saat_resep: d.harga_saat_resep,
                subtotal: d.jumlah_obat * d.harga_saat_resep,
              });
            }
          }
          return [rows, []];
        }
        if (s.includes('FROM obat WHERE kode_obat = ? FOR UPDATE')) {
          await acquireOb01Lock();
          holdsLock = true;
          const ob = state.obat.find((o) => o.kode_obat === params[0]);
          uncommittedObatStok = ob ? ob.stok : null;
          return [ob ? [{ ...ob }] : [], []];
        }
        if (s.startsWith('UPDATE obat SET stok = stok - ? WHERE kode_obat = ?')) {
          const [qty, kode] = params;
          const ob = state.obat.find((o) => o.kode_obat === kode);
          uncommittedObatStok = (uncommittedObatStok ?? ob.stok) - Number(qty);
          return [{ affectedRows: 1 }, []];
        }
        return [[], []];
      },
    };
    return conn;
  };

  const mockPool = {
    async getConnection() {
      return makeConnection();
    },
    async query(sql, params = []) {
      const s = sql.trim();
      if (s.includes('FROM pasien_identitas WHERE no_rm = ?')) {
        return [state.pasien_identitas.filter((p) => p.no_rm === params[0]), []];
      }
      if (s.includes('FROM pasien_klinis WHERE no_rm = ?')) {
        return [state.pasien_klinis.filter((p) => p.no_rm === params[0]), []];
      }
      if (s.includes('FROM kunjungan k') && s.includes('WHERE k.unit_layanan = ?')) {
        return [
          state.kunjungan
            .filter((k) => k.unit_layanan === params[0])
            .map((k) => ({ ...k, nama_pasien: 'Budi Santoso', nama_dokter: 'dr. Andi Wijaya, Sp.PD' })),
          [],
        ];
      }
      if (s.includes('SELECT kode_obat, nama_obat, satuan, stok FROM obat WHERE kode_obat = ?')) {
        return [state.obat.filter((o) => o.kode_obat === params[0]), []];
      }
      if (s.includes('SELECT kode_obat, nama_obat, stok FROM obat WHERE kode_obat = ?')) {
        return [state.obat.filter((o) => o.kode_obat === params[0]), []];
      }
      if (s.includes('UNION') || s.includes('LEFT JOIN') || s.includes('INNER JOIN')) {
        return [[{ no_rm: 'RM001', nama_pasien: 'Budi Santoso' }], []];
      }
      return [[], []];
    },
  };

  db.setPool(mockPool);
  const app = createApp();

  await t.test('petugas_daftar is strictly blocked from pasien_klinis (403 Forbidden)', async () => {
    const res = await invokeApp(app, {
      url: '/api/pasien/RM001/klinis',
      headers: { 'x-user-role': 'petugas_daftar' },
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.error, 'FORBIDDEN_RBAC');
    assert.match(body.message, /pasien_klinis/i);
  });

  await t.test('dokter can access pasien_klinis (200 OK)', async () => {
    const res = await invokeApp(app, {
      url: '/api/pasien/RM001/klinis',
      headers: { 'x-user-role': 'dokter' },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.klinis.golongan_darah, 'O');
  });

  await t.test('POST /pasien rejects duplicate NIK with 409 Conflict and returns existing no_rm', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/pasien',
      headers: { 'x-user-role': 'petugas_daftar' },
      body: {
        nik: '3175011201900001',
        nama_pasien: 'Duplikat Budi',
        tanggal_lahir: '1990-01-12',
        jenis_kelamin: 'L',
        alamat: 'Jakarta',
        no_telepon: '081200000000',
      },
    });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.error, 'DUPLICATE_NIK');
    assert.equal(body.existing_no_rm, 'RM001');
  });

  await t.test('GET /kunjungan supports horizontal fragmentation unit_layanan filter', async () => {
    const okRes = await invokeApp(app, {
      url: '/api/kunjungan?unit_layanan=IGD',
      headers: { 'x-user-role': 'petugas_daftar' },
    });
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.fragmentasi_unit, 'IGD');
    assert.equal(okBody.data.length, 1);

    const badRes = await invokeApp(app, {
      url: '/api/kunjungan?unit_layanan=INVALID',
      headers: { 'x-user-role': 'petugas_daftar' },
    });
    assert.equal(badRes.status, 400);
  });

  await t.test('Rawat Inap Check-In copies tarif_harian and Check-Out calculates bill with locked tariff', async () => {
    const checkinRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/rawat-inap/checkin',
      headers: { 'x-user-role': 'dokter' },
      body: {
        id_kunjungan: 'KJ001',
        kode_kamar: 'KM102',
        tanggal_masuk: '2026-11-10 10:00:00',
      },
    });
    assert.equal(checkinRes.status, 201);
    const checkinBody = await checkinRes.json();
    assert.equal(checkinBody.data.tarif_saat_inap, 300000);
    assert.equal(state.kamar[0].status_kamar, 'Terisi');

    // Simulate admin raising master kamar tarif_harian AFTER check-in
    state.kamar[0].tarif_harian = 450000;

    // Kasir checks out 2 days later
    const checkoutRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/rawat-inap/checkout',
      headers: { 'x-user-role': 'kasir_keuangan' },
      body: {
        id_rawat_inap: checkinBody.data.id_rawat_inap,
        tanggal_keluar: '2026-11-12 10:00:00',
      },
    });
    assert.equal(checkoutRes.status, 200);
    const checkoutBody = await checkoutRes.json();
    // 2 days * 300,000 (locked) + (2 * 10,000 obat) = 620,000
    assert.equal(checkoutBody.tagihan.lama_inap, 2);
    assert.equal(checkoutBody.tagihan.tarif_saat_inap, 300000);
    assert.equal(checkoutBody.tagihan.tarif_master_sekarang, 450000);
    assert.equal(checkoutBody.tagihan.biaya_kamar, 600000);
    assert.equal(checkoutBody.tagihan.biaya_obat, 20000);
    assert.equal(checkoutBody.tagihan.total_tagihan, 620000);
    assert.equal(state.kamar[0].status_kamar, 'Tersedia');
  });

  await t.test('POST /simulasi-konkurensi proves T1 ROLLBACK + T2 COMMIT leaves accurate stock (50 -> 45)', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/simulasi-konkurensi',
      headers: { 'x-user-role': 'petugas_farmasi' },
      body: { kode_obat: 'OB01', t1_qty: 10, t2_qty: 5 },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.stok_awal, 50);
    assert.equal(body.t1.aksi_akhir, 'ROLLBACK');
    assert.equal(body.t2.aksi_akhir, 'COMMIT');
    assert.equal(body.t2.stok_terbaca, 50);
    assert.equal(body.stok_akhir, 45);
    assert.equal(body.integritas_terjaga.no_dirty_read, true);
    assert.equal(body.integritas_terjaga.no_lost_update, true);
    assert.equal(body.integritas_terjaga.valid, true);
  });

  await t.test('Laporan Analitik requires admin_rs role and serves all 6 reports', async () => {
    const denied = await invokeApp(app, {
      url: '/api/laporan/kunjungan-igd',
      headers: { 'x-user-role': 'petugas_daftar' },
    });
    assert.equal(denied.status, 403);

    const endpoints = [
      'kunjungan-igd',
      'kunjungan-dokter',
      'audit-tarif',
      'pasien-igd-atau-inap',
      'pasien-belum-inap',
      'pasien-poli-dan-igd',
    ];
    for (const ep of endpoints) {
      const res = await invokeApp(app, {
        url: `/api/laporan/${ep}`,
        headers: { 'x-user-role': 'admin_rs' },
      });
      assert.equal(res.status, 200, `Expected 200 on /laporan/${ep}`);
      const body = await res.json();
      assert.ok(body.judul);
      assert.ok(body.aljabar_relasional);
      assert.ok(body.tujuan_bisnis);
      assert.ok(Array.isArray(body.relasi_terlibat));
      assert.ok(Array.isArray(body.data));
    }
  });
});
