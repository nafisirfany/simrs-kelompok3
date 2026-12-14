import React, { useEffect, useState } from 'react';
import {
  Pill,
  Plus,
  Play,
  CheckCircle2,
  XCircle,
  Zap,
  ShieldCheck,
  Clock,
  PackagePlus,
} from 'lucide-react';
import { apiRequest, formatRupiah, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AccessDenied from '../components/AccessDenied.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

export default function FarmasiResepPage() {
  const { role, currentUser, demoMode } = useAuth();
  const [obatList, setObatList] = useState([]);
  const [resepList, setResepList] = useState([]);
  const [kunjunganList, setKunjunganList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const [resepForm, setResepForm] = useState({
    id_kunjungan: '',
    items: [{ kode_obat: 'OB01', jumlah_obat: 1, aturan_pakai: '3x1 sesudah makan' }],
  });

  const [newObat, setNewObat] = useState({
    nama_obat: '',
    satuan: 'Strip',
    harga_satuan: '',
    stok: 50,
  });

  const [simResult, setSimResult] = useState(null);
  const [simRunning, setSimRunning] = useState(false);
  const [simObat, setSimObat] = useState('OB01');

  const canView = currentUser.permissions.viewResep || currentUser.permissions.manageObat;
  const canCreateResep = currentUser.permissions.createResep;
  const canProcessResep = currentUser.permissions.processResep;
  const canManageObat = currentUser.permissions.manageObat;
  const canRunSimulation = currentUser.permissions.simulasiKonkurensi;

  const loadData = async () => {
    if (!canView) return;
    setLoading(true);
    try {
      const requests = [apiRequest('/resep')];
      if (currentUser.permissions.createResep || currentUser.permissions.manageObat) {
        requests.push(apiRequest('/obat'));
      }
      if (currentUser.permissions.createResep) {
        requests.push(apiRequest('/kunjungan'));
      }
      const [resepRes, obatRes, kunjunganRes] = await Promise.all(requests);
      setResepList(resepRes.data || []);
      if (obatRes?.data) {
        setObatList(obatRes.data);
      }
      if (kunjunganRes?.data) {
        setKunjunganList(kunjunganRes.data);
        if (kunjunganRes.data.length > 0 && !resepForm.id_kunjungan) {
          setResepForm((prev) => ({ ...prev, id_kunjungan: kunjunganRes.data[0].id_kunjungan }));
        }
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [role]);

  if (!canView) {
    return (
      <AccessDenied
        moduleName="Farmasi & Resep"
        reason="Halaman ini hanya tersedia untuk Dokter, Petugas Farmasi, Kasir, dan Manajemen RS."
        allowedRolesLabel="Dokter, Petugas Farmasi, Kasir / Keuangan, Manajemen RS"
      />
    );
  }

  const handleAddResepItem = () => {
    setResepForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { kode_obat: obatList[0]?.kode_obat || 'OB01', jumlah_obat: 1, aturan_pakai: '3x1' },
      ],
    }));
  };

  const handleCreateResep = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await apiRequest('/resep', {
        method: 'POST',
        body: resepForm,
      });
      setMessage({ type: 'success', text: res.message });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleProsesResep = async (id_resep) => {
    setMessage(null);
    try {
      const res = await apiRequest(`/resep/${id_resep}/proses`, { method: 'POST' });
      setMessage({ type: 'success', text: res.message });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleBatalResep = async (id_resep) => {
    setMessage(null);
    try {
      const res = await apiRequest(`/resep/${id_resep}/batal`, { method: 'POST' });
      setMessage({ type: 'success', text: res.message });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleAddObat = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await apiRequest('/obat', {
        method: 'POST',
        body: {
          ...newObat,
          harga_satuan: Number(newObat.harga_satuan),
          stok: Number(newObat.stok),
        },
      });
      setMessage({ type: 'success', text: res.message });
      setNewObat({ nama_obat: '', satuan: 'Strip', harga_satuan: '', stok: 50 });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleRestock = async (kode_obat, currentStok) => {
    setMessage(null);
    try {
      const res = await apiRequest(`/obat/${kode_obat}`, {
        method: 'PUT',
        body: { stok: Number(currentStok) + 20 },
      });
      setMessage({ type: 'success', text: `${res.message} (+20 stok)` });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleRunSimulasiKonkurensi = async () => {
    setSimRunning(true);
    setMessage(null);
    try {
      const res = await apiRequest('/simulasi-konkurensi', {
        method: 'POST',
        body: { kode_obat: simObat, t1_qty: 10, t2_qty: 5 },
      });
      setSimResult(res);
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSimRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="pt-1 pb-2 border-b-2 border-[#141414]">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#1446A0] mb-1">
          <span className="w-2.5 h-2.5 bg-[#F5B800] border border-[#141414] inline-block" />
          Instalasi Farmasi &amp; Apotek
        </div>
        <SplitWordHeading
          text="Farmasi, Resep & Stok Obat"
          as="h1"
          className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#141414]"
        />
      </div>

      {message && (
        <div
          className={`p-4 border-2 border-[#141414] shadow-[3px_3px_0px_#141414] text-xs font-bold ${
            message.type === 'success'
              ? 'bg-[#F5B800] text-[#141414]'
              : 'bg-[#E12D26] text-white'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Concurrency Simulation Card (Demo Mode Only) */}
      {demoMode && canRunSimulation && (
        <div className="bg-[#141414] text-white border-2 border-[#141414] shadow-[6px_6px_0px_#F5B800] p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#F5B800] text-[#141414] text-xs font-extrabold uppercase">
                <Zap className="w-3.5 h-3.5" />
                Mode Penguji SBD — Uji Konkurensi ACID
              </div>
              <h2 className="text-xl font-black uppercase">
                Simulasi Konkurensi Farmasi (T1 vs T2)
              </h2>
              <p className="text-xs text-neutral-300 max-w-2xl">
                Menjalankan 2 koneksi paralel pada <code className="text-[#F5B800]">{simObat}</code>{' '}
                dengan isolasi <code>REPEATABLE READ</code> + <code>SELECT ... FOR UPDATE</code>:
                <strong> T1 mengurangi 10 unit lalu ROLLBACK</strong>,{' '}
                <strong>T2 mengurangi 5 unit lalu COMMIT</strong>.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {obatList.length > 0 && (
                <select
                  value={simObat}
                  onChange={(e) => setSimObat(e.target.value)}
                  className="bg-neutral-900 border-2 border-white text-white text-xs font-bold px-3 py-2.5"
                >
                  {obatList.map((o) => (
                    <option key={o.kode_obat} value={o.kode_obat}>
                      {o.kode_obat} (Stok: {o.stok})
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={handleRunSimulasiKonkurensi}
                disabled={simRunning}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F5B800] hover:bg-[#e5aa00] text-[#141414] border-2 border-white font-extrabold uppercase text-xs"
              >
                <Play className="w-4 h-4" />
                {simRunning ? 'Menjalankan...' : 'Jalankan T1 vs T2'}
              </button>
            </div>
          </div>

          {simResult && (
            <div className="bg-neutral-900 border-2 border-white/20 p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-[#141414] border border-white/20">
                  <div className="text-[11px] text-neutral-400">
                    Stok Awal ({simResult.kode_obat})
                  </div>
                  <div className="text-2xl font-black text-white">{simResult.stok_awal}</div>
                </div>
                <div className="p-3 bg-[#E12D26]/20 border border-[#E12D26]">
                  <div className="text-[11px] text-red-300">
                    T1 (-{simResult.t1.pengurangan_dicoba})
                  </div>
                  <div className="text-lg font-black text-red-400">{simResult.t1.aksi_akhir}</div>
                  <div className="text-[11px] text-neutral-300">
                    Uncommitted: {simResult.t1.stok_uncommitted}
                  </div>
                </div>
                <div className="p-3 bg-[#1446A0]/30 border border-[#1446A0]">
                  <div className="text-[11px] text-blue-200">
                    T2 (-{simResult.t2.pengurangan_disimpan})
                  </div>
                  <div className="text-lg font-black text-blue-300">{simResult.t2.aksi_akhir}</div>
                  <div className="text-[11px] text-neutral-300">
                    Terbaca T2: {simResult.t2.stok_terbaca}
                  </div>
                </div>
                <div className="p-3 bg-[#F5B800] text-[#141414]">
                  <div className="text-[11px] font-bold">Stok Akhir Aktual</div>
                  <div className="text-2xl font-black">{simResult.stok_akhir}</div>
                  <div className="text-[11px] font-bold">
                    Ekspektasi: {simResult.expected_stok_akhir}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#141414] font-extrabold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Bebas Dirty Read:{' '}
                  {simResult.integritas_terjaga.no_dirty_read ? 'TERBUKTI' : 'GAGAL'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#141414] font-extrabold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Bebas Lost Update:{' '}
                  {simResult.integritas_terjaga.no_lost_update ? 'TERBUKTI' : 'GAGAL'}
                </span>
              </div>

              <div className="space-y-1.5 text-xs font-mono">
                <div className="text-neutral-300 font-bold flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Timeline Eksekusi Paralel:
                </div>
                {simResult.timeline.map((step, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 bg-[#141414] px-3 py-2 border border-white/15"
                  >
                    <span className="text-neutral-400 shrink-0 w-14">+{step.waktu_ms}ms</span>
                    <span
                      className={`shrink-0 font-bold w-6 ${
                        step.transaksi === 'T1' ? 'text-[#E12D26]' : 'text-[#F5B800]'
                      }`}
                    >
                      {step.transaksi}
                    </span>
                    <span className="text-blue-300 shrink-0">{step.event}:</span>
                    <span className="text-neutral-200">{step.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Electronic Prescription */}
      {canCreateResep && (
        <MotionCard delay={0.04} className="bauhaus-card p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#141414]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#1446A0] text-white border border-[#141414] flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <SplitWordHeading
                text="Buat Resep Obat Pasien"
                as="h3"
                className="text-base font-black uppercase tracking-wider text-[#141414]"
              />
            </div>
            <span className="text-xs font-medium text-neutral-600">
              Resep langsung masuk ke antrean Farmasi
            </span>
          </div>

          <form onSubmit={handleCreateResep} className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                Kunjungan Pasien
              </label>
              <select
                required
                value={resepForm.id_kunjungan}
                onChange={(e) => setResepForm({ ...resepForm, id_kunjungan: e.target.value })}
                className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
              >
                <option value="">-- Pilih Kunjungan --</option>
                {kunjunganList.map((k) => (
                  <option key={k.id_kunjungan} value={k.id_kunjungan}>
                    {k.id_kunjungan} — {k.nama_pasien} ({k.unit_layanan})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold uppercase tracking-wider text-[#141414]">
                  Daftar Obat Resep
                </label>
                <button
                  type="button"
                  onClick={handleAddResepItem}
                  className="text-xs font-extrabold uppercase text-[#1446A0] hover:underline"
                >
                  + Tambah Obat
                </button>
              </div>
              {resepForm.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={item.kode_obat}
                    onChange={(e) => {
                      const next = [...resepForm.items];
                      next[idx].kode_obat = e.target.value;
                      setResepForm({ ...resepForm, items: next });
                    }}
                    className="sm:col-span-5 px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] font-bold text-xs"
                  >
                    {obatList.map((o) => (
                      <option key={o.kode_obat} value={o.kode_obat}>
                        {o.nama_obat} ({formatRupiah(o.harga_satuan)}, Stok: {o.stok})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.jumlah_obat}
                    onChange={(e) => {
                      const next = [...resepForm.items];
                      next[idx].jumlah_obat = Number(e.target.value);
                      setResepForm({ ...resepForm, items: next });
                    }}
                    placeholder="Qty"
                    className="sm:col-span-2 px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] font-bold text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={item.aturan_pakai}
                    onChange={(e) => {
                      const next = [...resepForm.items];
                      next[idx].aturan_pakai = e.target.value;
                      setResepForm({ ...resepForm, items: next });
                    }}
                    placeholder="Aturan pakai"
                    className="sm:col-span-4 px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] text-xs"
                  />
                  <button
                    type="button"
                    disabled={resepForm.items.length === 1}
                    onClick={() =>
                      setResepForm({
                        ...resepForm,
                        items: resepForm.items.filter((_, i) => i !== idx),
                      })
                    }
                    className="sm:col-span-1 px-2 py-2 bg-[#E12D26] text-white border-2 border-[#141414] text-xs font-bold disabled:opacity-30"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#1446A0] hover:bg-[#0F367D] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[3px_3px_0px_#141414]"
            >
              Kirim Resep ke Farmasi
            </button>
          </form>
        </MotionCard>
      )}

      {/* Daftar Resep */}
      <MotionCard delay={0.08} className="bauhaus-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pill className="w-5 h-5 text-[#E12D26]" />
            <SplitWordHeading
              text="Antrean & Riwayat Resep Obat"
              as="h3"
              className="text-base font-black uppercase tracking-wider text-[#141414]"
            />
          </div>
          {demoMode && (
            <span className="text-xs text-neutral-600">
              Pemrosesan memakai <code>SELECT ... FOR UPDATE</code>
            </span>
          )}
        </div>

        <div className="space-y-3">
          {loading ? (
            <p className="text-sm text-neutral-600 py-4 text-center">Memuat antrean resep...</p>
          ) : resepList.length === 0 ? (
            <p className="text-sm text-neutral-600 py-4 text-center">Belum ada resep obat.</p>
          ) : (
            resepList.map((r) => (
              <div
                key={r.id_resep}
                className="border-2 border-[#141414] bg-[#F4F1EA] p-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b-2 border-[#141414]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-[#1446A0]">{r.id_resep}</span>
                      <span
                        className={`px-2.5 py-0.5 border border-[#141414] text-[10px] font-extrabold uppercase ${
                          r.status_resep === 'Selesai'
                            ? 'bg-[#1446A0] text-white'
                            : r.status_resep === 'Batal'
                            ? 'bg-[#E12D26] text-white'
                            : 'bg-[#F5B800] text-[#141414]'
                        }`}
                      >
                        {r.status_resep}
                      </span>
                      <span className="text-xs font-bold text-neutral-600">
                        • {r.unit_layanan} ({r.id_kunjungan})
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-[#141414] mt-1">
                      Pasien: {r.nama_pasien} ({r.no_rm}) —{' '}
                      <span className="font-semibold text-neutral-700">{r.nama_dokter}</span>
                    </div>
                    <div className="text-xs text-neutral-600">
                      {formatDateTime(r.tanggal_resep)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right mr-2">
                      <div className="text-[10px] font-extrabold uppercase text-neutral-500">
                        Total Resep
                      </div>
                      <div className="font-black text-[#141414]">
                        {formatRupiah(r.total_biaya_resep)}
                      </div>
                    </div>
                    {['Menunggu', 'Diproses'].includes(r.status_resep) && canProcessResep && (
                      <button
                        onClick={() => handleProsesResep(r.id_resep)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#1446A0] hover:bg-[#141414] text-white border border-[#141414] text-xs font-extrabold uppercase"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Serahkan Obat
                      </button>
                    )}
                    {['Menunggu', 'Diproses'].includes(r.status_resep) &&
                      (canProcessResep || canCreateResep) && (
                        <button
                          onClick={() => handleBatalResep(r.id_resep)}
                          className="inline-flex items-center gap-1 px-3 py-2 bg-[#E12D26] text-white border border-[#141414] text-xs font-extrabold uppercase"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Batal
                        </button>
                      )}
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto bg-white border border-[#141414] p-3">
                  {r.items.length === 0 ? (
                    <p className="text-xs italic text-neutral-500">
                      Resep dibatalkan / tidak ada item obat.
                    </p>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="text-neutral-500 font-extrabold uppercase border-b border-neutral-200">
                        <tr>
                          <th className="py-1.5">Nama Obat</th>
                          <th className="py-1.5">Jumlah</th>
                          <th className="py-1.5">Aturan Pakai</th>
                          <th className="py-1.5">Harga Satuan</th>
                          <th className="py-1.5 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {r.items.map((it) => (
                          <tr key={it.kode_obat}>
                            <td className="py-1.5 font-bold text-[#141414]">
                              {it.nama_obat}
                              {canProcessResep && (
                                <span className="text-neutral-500 font-normal ml-1">
                                  (Stok: {it.stok_saat_ini})
                                </span>
                              )}
                            </td>
                            <td className="py-1.5">
                              {it.jumlah_obat} {it.satuan}
                            </td>
                            <td className="py-1.5 text-neutral-700">{it.aturan_pakai}</td>
                            <td className="py-1.5">{formatRupiah(it.harga_saat_resep)}</td>
                            <td className="py-1.5 text-right font-extrabold">
                              {formatRupiah(it.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </MotionCard>

      {/* Master Obat Inventory */}
      {obatList.length > 0 && (
        <MotionCard delay={0.12} className="bauhaus-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <PackagePlus className="w-5 h-5 text-[#1446A0]" />
            <SplitWordHeading
              text="Daftar Stok & Harga Obat"
              as="h3"
              className="text-base font-black uppercase tracking-wider text-[#141414]"
            />
          </div>

          {canManageObat && (
            <form onSubmit={handleAddObat} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
              <input
                type="text"
                required
                placeholder="Nama Obat Baru"
                value={newObat.nama_obat}
                onChange={(e) => setNewObat({ ...newObat, nama_obat: e.target.value })}
                className="sm:col-span-2 px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                required
                placeholder="Satuan (Strip/Botol)"
                value={newObat.satuan}
                onChange={(e) => setNewObat({ ...newObat, satuan: e.target.value })}
                className="px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
              />
              <input
                type="number"
                required
                min={100}
                placeholder="Harga Satuan"
                value={newObat.harga_satuan}
                onChange={(e) => setNewObat({ ...newObat, harga_satuan: e.target.value })}
                className="px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-[#F5B800] hover:bg-[#e5aa00] text-[#141414] border-2 border-[#141414] font-extrabold uppercase"
              >
                + Tambah Obat
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-y-2 border-[#141414]">
                <tr>
                  <th className="py-2.5 px-3">Kode</th>
                  <th className="py-2.5 px-3">Nama Obat</th>
                  <th className="py-2.5 px-3">Satuan</th>
                  <th className="py-2.5 px-3">Harga Satuan</th>
                  <th className="py-2.5 px-3">Stok Tersedia</th>
                  {canManageObat && <th className="py-2.5 px-3 text-right">Pengadaan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {obatList.map((o) => (
                  <tr key={o.kode_obat} className="hover:bg-[#FFFDF5]">
                    <td className="py-2.5 px-3 font-mono font-extrabold text-[#1446A0]">
                      {o.kode_obat}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#141414]">{o.nama_obat}</td>
                    <td className="py-2.5 px-3 text-neutral-700">{o.satuan}</td>
                    <td className="py-2.5 px-3 font-semibold">{formatRupiah(o.harga_satuan)}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 border border-[#141414] text-xs font-extrabold ${
                          o.stok < 60
                            ? 'bg-[#F5B800] text-[#141414]'
                            : 'bg-[#1446A0] text-white'
                        }`}
                      >
                        {o.stok}
                      </span>
                    </td>
                    {canManageObat && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => handleRestock(o.kode_obat, o.stok)}
                          className="px-2.5 py-1 bg-[#F4F1EA] hover:bg-[#141414] hover:text-white border border-[#141414] text-xs font-extrabold uppercase"
                        >
                          +20 Stok
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </MotionCard>
      )}
    </div>
  );
}
