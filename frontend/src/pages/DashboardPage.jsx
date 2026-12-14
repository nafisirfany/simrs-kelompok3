import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  SlidersHorizontal,
  MoreHorizontal,
  MoreVertical,
  Send,
  BedDouble,
  Stethoscope,
  Pill,
  FileText,
  Folder,
  Sparkles,
} from 'lucide-react';
import { apiRequest, formatRupiah } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

const BARCODE_HEIGHTS = [16, 22, 14, 26, 20, 18, 28, 22, 16, 24, 28, 18, 24, 20, 14, 26, 20, 16];
const DOT_COLUMNS = [1, 2, 1, 3, 2, 4, 2, 5, 3, 2, 1, 2];

export default function DashboardPage({ onNavigate }) {
  const { role, currentUser, demoMode } = useAuth();
  const [summary, setSummary] = useState(null);
  const [visits, setVisits] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [inapList, setInapList] = useState([]);
  const [unitFilter, setUnitFilter] = useState('SEMUA');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantReply, setAssistantReply] = useState('');

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      setError('');
      try {
        const dashPromise = apiRequest('/dashboard');
        const pasienPromise = apiRequest('/pasien').catch(() => ({ data: [] }));
        const visitsPromise = currentUser.permissions.viewKunjungan
          ? apiRequest('/kunjungan').catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] });
        const doctorsPromise = ['petugas_daftar', 'dokter', 'admin_rs'].includes(role)
          ? apiRequest('/dokter').catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] });
        const inapPromise = currentUser.permissions.viewRawatInap
          ? apiRequest('/rawat-inap').catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] });

        const [dashRes, pasienRes, visitsRes, doctorsRes, inapRes] = await Promise.all([
          dashPromise,
          pasienPromise,
          visitsPromise,
          doctorsPromise,
          inapPromise,
        ]);

        if (!active) return;
        setSummary(dashRes);
        setPatients(pasienRes.data || []);
        setVisits(visitsRes.data || []);
        setDoctors(doctorsRes.data || []);
        setInapList(inapRes.data || []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [role]);

  const filteredVisits = useMemo(() => {
    return visits.filter((v) => unitFilter === 'SEMUA' || v.unit_layanan === unitFilter);
  }, [visits, unitFilter]);

  const recentRows = useMemo(() => {
    if (filteredVisits.length > 0) {
      return filteredVisits.slice(0, 4).map((v) => ({
        id: v.id_kunjungan,
        no_rm: v.no_rm,
        name: v.nama_pasien,
        sub: v.id_kunjungan,
        place: v.unit_layanan,
        done: Boolean(v.diagnosis),
        statusLabel: v.diagnosis ? 'Selesai' : 'Menunggu',
        actionTarget: 'unit-layanan',
      }));
    }
    return patients.slice(0, 4).map((p) => ({
      id: p.no_rm,
      no_rm: p.no_rm,
      name: p.nama_pasien,
      sub: p.no_rm,
      place: p.alamat ? p.alamat.split(',')[0] : 'Terdaftar',
      done: true,
      statusLabel: 'Aktif',
      actionTarget: currentUser.permissions.pendaftaran ? 'pendaftaran' : 'rawat-inap',
    }));
  }, [filteredVisits, patients, currentUser.permissions.pendaftaran]);

  // Fixed proportional unit bars capped at 78% height so labels & bars always fit comfortably
  const unitBars = useMemo(() => {
    const igd = summary?.kunjunganPerUnit?.IGD ?? 0;
    const poli = summary?.kunjunganPerUnit?.Poliklinik ?? 0;
    const inap = summary?.kunjunganPerUnit?.['Rawat Inap'] ?? 0;
    const kamarReady = summary?.statusKamar?.Tersedia ?? 0;
    const resepWait = summary?.resepMenunggu ?? 0;
    const maxVal = Math.max(igd, poli, inap, kamarReady, resepWait, 1);

    const calcPct = (val) => (val === 0 ? 10 : Math.min(78, Math.max(24, Math.round((val / maxVal) * 76))));

    return [
      { label: 'IGD', value: igd, pct: calcPct(igd), barClass: 'bg-bauhaus-stripes border-2 border-[#141414]' },
      { label: 'Poli', value: poli, pct: calcPct(poli), barClass: 'bg-[#1446A0] border-2 border-[#141414]' },
      { label: 'Inap', value: inap, pct: calcPct(inap), barClass: 'bg-[#141414] border-2 border-[#141414]' },
      { label: 'Kamar', value: kamarReady, pct: calcPct(kamarReady), barClass: 'bg-[#F5B800] border-2 border-[#141414]' },
      { label: 'Resep', value: resepWait, pct: calcPct(resepWait), barClass: 'bg-white border-2 border-[#141414]' },
    ];
  }, [summary]);

  const totalBillingPreview = useMemo(() => {
    if (inapList.length > 0) {
      return inapList.reduce((acc, r) => acc + Number(r.total_tagihan || 0), 0);
    }
    return 0;
  }, [inapList]);

  // Fixed bounded heights (max total stack = 102px inside 172px chart area -> never overflows background!)
  const stackedOverviewColumns = useMemo(() => {
    const igd = summary?.kunjunganPerUnit?.IGD ?? 0;
    const poli = summary?.kunjunganPerUnit?.Poliklinik ?? 0;
    const inap = summary?.kunjunganPerUnit?.['Rawat Inap'] ?? 0;
    const hasBilling = totalBillingPreview > 0;

    const rawScores = [
      {
        label: 'IGD',
        topLabel: `${igd} Kunj.`,
        score: Math.max(1, igd * 18),
      },
      {
        label: 'Poliklinik',
        topLabel: `${poli} Kunj.`,
        score: Math.max(1, poli * 18),
      },
      {
        label: 'Rawat Inap',
        topLabel: hasBilling ? formatRupiah(totalBillingPreview) : `${inap} Pasien`,
        score: hasBilling ? Math.max(igd, poli, inap, 1) * 28 : Math.max(1, inap * 18),
      },
    ];

    const maxScore = Math.max(...rawScores.map((s) => s.score), 1);

    return rawScores.map((item) => {
      const totalPx = Math.min(96, Math.max(36, Math.round((item.score / maxScore) * 96)));
      const h1 = Math.max(10, Math.round(totalPx * 0.4));
      const h2 = Math.max(10, Math.round(totalPx * 0.34));
      const h3 = Math.max(8, totalPx - h1 - h2);
      return { ...item, h1, h2, h3 };
    });
  }, [summary, totalBillingPreview]);

  const handleCycleFilter = () => {
    const order = ['SEMUA', 'IGD', 'Poliklinik', 'Rawat Inap'];
    const next = order[(order.indexOf(unitFilter) + 1) % order.length];
    setUnitFilter(next);
  };

  const handleExportCsv = () => {
    const rows = filteredVisits.length > 0 ? filteredVisits : patients;
    if (!rows.length) return;
    const keys = Object.keys(rows[0]);
    const csv = [
      keys.join(','),
      ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `simrs-ringkasan-${role}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runQuickAssistant = (promptText) => {
    const text = (promptText || assistantQuery).trim().toLowerCase();
    if (!text) return;

    if (text.includes('obat') || text.includes('stok')) {
      const low = summary?.obatStokMenipis || [];
      setAssistantReply(
        low.length > 0
          ? `Terdapat ${low.length} obat dengan stok < 60 unit: ${low
              .map((o) => `${o.nama_obat} (${o.stok} ${o.satuan})`)
              .join(', ')}.`
          : 'Seluruh persediaan obat di farmasi saat ini aman (>= 60 unit).'
      );
    } else if (text.includes('kamar') || text.includes('bed')) {
      const k = summary?.statusKamar || { Tersedia: 0, Terisi: 0, Perbaikan: 0 };
      setAssistantReply(
        `Status kamar saat ini: ${k.Tersedia} kamar tersedia, ${k.Terisi} terisi, dan ${k.Perbaikan} perbaikan.`
      );
    } else if (text.includes('igd') || text.includes('kunjungan') || text.includes('antrean')) {
      const u = summary?.kunjunganPerUnit || { IGD: 0, Poliklinik: 0, 'Rawat Inap': 0 };
      setAssistantReply(
        `Total ${summary?.totalKunjungan ?? 0} kunjungan aktif — IGD: ${u.IGD}, Poliklinik: ${u.Poliklinik}, Rawat Inap: ${u['Rawat Inap']}.`
      );
    } else {
      setAssistantReply(
        `Ringkasan: ${summary?.totalPasien ?? 0} pasien terdaftar, ${summary?.statusKamar?.Tersedia ?? 0} kamar tersedia, dan ${summary?.resepMenunggu ?? 0} resep menunggu.`
      );
    }
  };

  const firstName = currentUser.staffName.split(' ')[0];
  const primaryDoctor = doctors[0] || {
    nama_dokter: 'dr. Andi Wijaya, Sp.PD',
    spesialisasi: 'Penyakit Dalam',
  };

  const alerts = [
    {
      title: `Kamar Tersedia: ${summary?.statusKamar?.Tersedia ?? 0} Unit`,
      sub: `${summary?.statusKamar?.Terisi ?? 0} kamar sedang terisi`,
      target: currentUser.permissions.viewRawatInap ? 'rawat-inap' : 'pendaftaran',
    },
    {
      title: `Stok Obat Menipis: ${summary?.obatStokMenipis?.length ?? 0} Item`,
      sub:
        (summary?.obatStokMenipis?.length ?? 0) > 0
          ? `${summary.obatStokMenipis[0].nama_obat} (${summary.obatStokMenipis[0].stok})`
          : 'Semua stok obat aman',
      target: currentUser.permissions.manageObat || currentUser.permissions.viewResep ? 'farmasi' : 'dashboard',
    },
    {
      title: `Antrean Resep Farmasi: ${summary?.resepMenunggu ?? 0}`,
      sub: 'Menunggu penyiapan apoteker',
      target: currentUser.permissions.viewResep ? 'farmasi' : 'dashboard',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Bauhaus Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1 pb-2 border-b-2 border-[#141414]">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#1446A0] mb-1">
            <span className="w-2.5 h-2.5 bg-[#E12D26] inline-block" />
            {currentUser.staffTitle} • {currentUser.unit}
          </div>
          <SplitWordHeading
            text={`Selamat Datang, ${currentUser.staffName}`}
            as="h1"
            className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#141414]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleCycleFilter}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414] text-xs font-extrabold uppercase tracking-wide text-[#141414] hover:bg-[#F5B800] transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filter: {unitFilter === 'SEMUA' ? 'Semua' : unitFilter}
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1446A0] hover:bg-[#0F367D] text-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414] text-xs font-extrabold uppercase tracking-wide transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#E12D26] text-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] text-xs font-bold">
          Gagal memuat data server: {error}
        </div>
      )}

      {/* Main 12-Column Bauhaus Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left/Center 8 Columns */}
        <div className="lg:col-span-8 space-y-5">
          {/* Top 3 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* KPI 1: Total Pasien */}
            <MotionCard
              delay={0.02}
              className="bauhaus-card p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
                  Total Pasien
                </span>
                <button
                  onClick={() =>
                    onNavigate(currentUser.permissions.pendaftaran ? 'pendaftaran' : 'dashboard')
                  }
                  className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#1446A0] hover:text-white transition-colors"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-end justify-between gap-3">
                <span className="text-3xl font-black tracking-tight text-[#141414]">
                  {loading ? '—' : summary?.totalPasien ?? 0}
                </span>
                <div className="flex items-end gap-[2.5px] h-7">
                  {BARCODE_HEIGHTS.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${h}px` }}
                      className={`w-[3px] ${i < 10 ? 'bg-[#1446A0]' : 'bg-neutral-300'}`}
                    />
                  ))}
                </div>
              </div>
            </MotionCard>

            {/* KPI 2: Kamar Tersedia */}
            <MotionCard
              delay={0.08}
              className="bauhaus-card p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
                  Kamar Tersedia
                </span>
                <button
                  onClick={() =>
                    onNavigate(currentUser.permissions.viewRawatInap ? 'rawat-inap' : 'dashboard')
                  }
                  className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#F5B800] transition-colors"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-end justify-between gap-3">
                <span className="text-3xl font-black tracking-tight text-[#141414]">
                  {loading ? '—' : summary?.statusKamar?.Tersedia ?? 0}
                </span>
                <div className="flex items-end gap-1">
                  {DOT_COLUMNS.map((dots, colIdx) => (
                    <div key={colIdx} className="flex flex-col gap-[2px]">
                      {Array.from({ length: dots }).map((_, dIdx) => (
                        <span
                          key={dIdx}
                          className={`w-1.5 h-1.5 border border-[#141414] ${
                            colIdx === 7 ? 'bg-[#E12D26]' : 'bg-[#F5B800]'
                          }`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </MotionCard>

            {/* KPI 3: Total Kunjungan */}
            <MotionCard
              delay={0.14}
              className="bauhaus-card p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-600">
                  Total Kunjungan
                </span>
                <button
                  onClick={() =>
                    onNavigate(currentUser.permissions.viewKunjungan ? 'unit-layanan' : 'dashboard')
                  }
                  className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#E12D26] hover:text-white transition-colors"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-end justify-between gap-3">
                <span className="text-3xl font-black tracking-tight text-[#141414]">
                  {loading ? '—' : summary?.totalKunjungan ?? 0}
                </span>
                <div className="flex items-center gap-1 h-7">
                  <span className="w-3 h-5 bg-[#E12D26] border border-[#141414]" />
                  <span className="w-3 h-5 bg-[#141414]" />
                  <span className="w-3 h-5 bg-[#F5B800] border border-[#141414]" />
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <span key={idx} className="w-[2px] h-4 bg-neutral-300" />
                  ))}
                </div>
              </div>
            </MotionCard>
          </div>

          {/* Row 2: Fixed Containment Bauhaus Charts */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Left Chart: Statistik Unit (Proportional + Distinct Bauhaus Colors + Labels) */}
            <MotionCard delay={0.18} className="md:col-span-5 bauhaus-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#141414]">
                  Statistik Unit
                </h3>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F5B800] border border-[#141414] px-2.5 py-0.5">
                  Aktif
                </span>
              </div>

              <div className="flex items-end justify-between gap-2.5 h-48 pt-1">
                {unitBars.map((bar) => (
                  <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full">
                    <div className="w-full flex-1 bg-[#F4F1EA] border-2 border-[#141414] p-1 flex flex-col justify-end items-center overflow-hidden">
                      <span className="text-[11px] font-black text-[#141414] mb-1">
                        {bar.value}
                      </span>
                      <div
                        style={{ height: `${bar.pct}%` }}
                        className={`w-full transition-all duration-500 ${bar.barClass}`}
                        title={`${bar.label}: ${bar.value}`}
                      />
                    </div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#141414]">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            </MotionCard>

            {/* Right Chart: Ringkasan Tagihan Rawat Inap (Strictly Contained Inside Frame) */}
            <MotionCard delay={0.22} className="md:col-span-7 bauhaus-card p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#141414]">
                    {totalBillingPreview > 0 ? 'Ringkasan Tagihan Rawat Inap' : 'Volume Layanan Unit'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-[11px] font-bold text-neutral-700">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 bg-[#1446A0] border border-[#141414]" /> Kamar
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 bg-[#F5B800] border border-[#141414]" /> Farmasi
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 bg-[#E12D26] border border-[#141414]" /> Poli &amp; IGD
                    </span>
                  </div>
                </div>
                <button
                  onClick={() =>
                    onNavigate(currentUser.permissions.viewRawatInap ? 'rawat-inap' : 'unit-layanan')
                  }
                  className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#1446A0] hover:text-white transition-colors shrink-0"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Strictly Bounded Plot Frame */}
              <div className="bg-[#F4F1EA] border-2 border-[#141414] px-4 pt-5 pb-3 h-48 flex items-end justify-between gap-4 overflow-hidden relative">
                {/* Subtle Bauhaus architectural guide lines */}
                <div className="absolute inset-x-4 top-1/3 border-t border-dashed border-[#141414]/20 pointer-events-none" />
                <div className="absolute inset-x-4 top-2/3 border-t border-dashed border-[#141414]/20 pointer-events-none" />

                {stackedOverviewColumns.map((col) => (
                  <div key={col.label} className="relative z-10 flex-1 flex flex-col items-center">
                    <span className="text-[11px] font-black text-[#141414] bg-white border border-[#141414] px-2 py-0.5 mb-2 whitespace-nowrap">
                      {col.topLabel}
                    </span>
                    <div className="w-full max-w-[92px] flex flex-col gap-[2px]">
                      <div
                        style={{ height: `${col.h3}px` }}
                        className="w-full bg-[#E12D26] border border-[#141414]"
                      />
                      <div
                        style={{ height: `${col.h2}px` }}
                        className="w-full bg-[#F5B800] border border-[#141414]"
                      />
                      <div
                        style={{ height: `${col.h1}px` }}
                        className="w-full bg-[#1446A0] border border-[#141414]"
                      />
                    </div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#141414] mt-2">
                      {col.label}
                    </span>
                  </div>
                ))}
              </div>
            </MotionCard>
          </div>

          {/* Row 3: Recent Patients + Numbered Info Operasional */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <MotionCard delay={0.26} className="md:col-span-7 bauhaus-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#141414]">
                  Pasien &amp; Kunjungan Terbaru
                </h3>
                <button
                  onClick={() =>
                    onNavigate(currentUser.permissions.viewKunjungan ? 'unit-layanan' : 'rawat-inap')
                  }
                  className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#141414] hover:text-white transition-colors"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-12 text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 px-2 pb-1 border-b border-[#141414]/20">
                  <div className="col-span-2">Kode</div>
                  <div className="col-span-4">Pasien</div>
                  <div className="col-span-2">Unit</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2 text-right">Aksi</div>
                </div>

                {recentRows.length === 0 ? (
                  <p className="text-xs text-neutral-500 py-6 text-center">
                    Belum ada data kunjungan yang sesuai filter.
                  </p>
                ) : (
                  recentRows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-12 items-center gap-2 px-2 py-2 hover:bg-[#F4F1EA] transition-colors text-xs border-b border-neutral-200 last:border-b-0"
                    >
                      <div className="col-span-2 font-mono font-extrabold text-[#141414]">
                        {row.sub}
                      </div>
                      <div className="col-span-4 flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-[#1446A0] border border-[#141414] text-white font-extrabold text-[10px] flex items-center justify-center shrink-0">
                          {row.name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#141414] truncate">{row.name}</div>
                          <div className="text-[10px] text-neutral-500">{row.no_rm}</div>
                        </div>
                      </div>
                      <div className="col-span-2 text-neutral-700 font-medium truncate">
                        {row.place}
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5">
                        <span
                          className={`inline-block w-2.5 h-2.5 rounded-full border border-[#141414] ${
                            row.done ? 'bg-[#1446A0]' : 'bg-[#F5B800]'
                          }`}
                        />
                        <span className="text-[11px] font-bold text-[#141414] truncate">
                          {row.statusLabel}
                        </span>
                      </div>
                      <div className="col-span-2 text-right">
                        <button
                          onClick={() => onNavigate(row.actionTarget)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1446A0] hover:bg-[#141414] text-white border border-[#141414] text-[10px] font-extrabold uppercase"
                        >
                          <FileText className="w-3 h-3" />
                          Buka
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </MotionCard>

            {/* Info Operasional (Bauhaus Color-Blocked List) */}
            <MotionCard delay={0.3} className="md:col-span-5 bauhaus-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#141414]">
                  Info Operasional
                </h3>
                {demoMode && (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 bg-[#F5B800] border border-[#141414] text-[#141414]">
                    PENGUJI
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {alerts.map((al, idx) => {
                  const isFirst = idx === 0;
                  return (
                    <button
                      key={al.title}
                      onClick={() => onNavigate(al.target)}
                      className={`w-full text-left p-3 border-2 border-[#141414] flex items-center justify-between gap-3 transition-all ${
                        isFirst
                          ? 'bg-[#1446A0] text-white shadow-[3px_3px_0px_#141414]'
                          : 'bg-[#F4F1EA] text-[#141414] hover:bg-[#F5B800]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full border border-[#141414] text-[11px] font-black flex items-center justify-center shrink-0 ${
                            isFirst ? 'bg-[#F5B800] text-[#141414]' : 'bg-white text-[#141414]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div
                          className={`w-8 h-8 border border-[#141414] flex items-center justify-center shrink-0 ${
                            isFirst ? 'bg-white text-[#1446A0]' : 'bg-white text-[#141414]'
                          }`}
                        >
                          <Folder className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{al.title}</div>
                          <div
                            className={`text-[10px] truncate ${
                              isFirst ? 'text-blue-100' : 'text-neutral-600'
                            }`}
                          >
                            {al.sub}
                          </div>
                        </div>
                      </div>
                      <MoreVertical
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isFirst ? 'text-white/80' : 'text-neutral-500'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </MotionCard>
          </div>
        </div>

        {/* Right 4 Columns */}
        <div className="lg:col-span-4 space-y-5">
          {/* Jadwal Dokter Praktik (Stacked Bauhaus Black Block) */}
          <MotionCard delay={0.16} className="bauhaus-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#141414]">
                Jadwal Dokter Praktik
              </h3>
              <button
                onClick={() =>
                  onNavigate(currentUser.permissions.viewKunjungan ? 'unit-layanan' : 'dashboard')
                }
                className="w-7 h-7 bg-[#F4F1EA] border-2 border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#1446A0] hover:text-white transition-colors"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative pt-2">
              <div className="mx-5 h-3 bg-[#F5B800] border-2 border-b-0 border-[#141414]" />
              <div className="mx-2.5 h-3 bg-[#E12D26] border-2 border-b-0 border-[#141414]" />
              <div className="bg-[#141414] text-white border-2 border-[#141414] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-black text-base leading-snug">
                      {primaryDoctor.nama_dokter}
                    </div>
                    <div className="text-xs text-neutral-300 mt-1">
                      {primaryDoctor.spesialisasi} • Shift Pagi 08.00 – 16.00
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onNavigate(currentUser.permissions.viewKunjungan ? 'unit-layanan' : 'dashboard')
                    }
                    className="w-7 h-7 bg-white border border-[#141414] text-[#141414] flex items-center justify-center shrink-0"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => {
                    if (currentUser.permissions.viewKunjungan) onNavigate('unit-layanan');
                    else if (currentUser.permissions.viewRawatInap) onNavigate('rawat-inap');
                    else if (currentUser.permissions.viewResep) onNavigate('farmasi');
                  }}
                  className="w-full py-2.5 px-4 bg-[#F5B800] hover:bg-[#e5aa00] text-[#141414] border-2 border-white text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  Buka Workspace Pelayanan
                </button>
              </div>
            </div>
          </MotionCard>

          {/* Bottom Right: Asisten SIMRS (Bauhaus Geometric Accent) */}
          <MotionCard delay={0.24} className="bauhaus-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-2 border-[#141414] px-3 py-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E12D26] border border-[#141414]" />
                Asisten SIMRS
              </span>
              <Sparkles className="w-4 h-4 text-[#1446A0]" />
            </div>

            <div className="text-center space-y-2 py-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#1446A0] border-2 border-[#141414] shadow-[3px_3px_0px_#F5B800] flex items-center justify-center text-white">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="text-sm font-extrabold text-[#141414]">
                Halo, {firstName}.
                <br />
                Ada yang ingin dicek cepat?
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runQuickAssistant();
              }}
              className="bg-[#F4F1EA] border-2 border-[#141414] p-3 space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={assistantQuery}
                  onChange={(e) => setAssistantQuery(e.target.value)}
                  placeholder="Ketik: stok obat, kamar, atau IGD..."
                  className="bg-transparent text-xs font-medium text-[#141414] placeholder:text-neutral-500 focus:outline-none w-full"
                />
                <button
                  type="submit"
                  className="w-7 h-7 bg-[#141414] hover:bg-[#1446A0] text-white flex items-center justify-center shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
              {assistantReply && (
                <p className="text-[11px] font-medium text-[#141414] bg-white border-2 border-[#141414] p-2.5 leading-relaxed">
                  {assistantReply}
                </p>
              )}
            </form>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => runQuickAssistant('stok obat')}
                className="p-2.5 bg-white hover:bg-[#F5B800] border-2 border-[#141414] shadow-[2px_2px_0px_#141414] text-center space-y-1 transition-colors"
              >
                <Pill className="w-4 h-4 mx-auto text-[#E12D26]" />
                <div className="text-[10px] font-extrabold uppercase text-[#141414]">Stok Obat</div>
              </button>
              <button
                type="button"
                onClick={() => runQuickAssistant('kamar')}
                className="p-2.5 bg-white hover:bg-[#F5B800] border-2 border-[#141414] shadow-[2px_2px_0px_#141414] text-center space-y-1 transition-colors"
              >
                <BedDouble className="w-4 h-4 mx-auto text-[#1446A0]" />
                <div className="text-[10px] font-extrabold uppercase text-[#141414]">Kamar</div>
              </button>
              <button
                type="button"
                onClick={() => runQuickAssistant('igd')}
                className="p-2.5 bg-white hover:bg-[#F5B800] border-2 border-[#141414] shadow-[2px_2px_0px_#141414] text-center space-y-1 transition-colors"
              >
                <Stethoscope className="w-4 h-4 mx-auto text-[#141414]" />
                <div className="text-[10px] font-extrabold uppercase text-[#141414]">IGD</div>
              </button>
            </div>
          </MotionCard>
        </div>
      </div>
    </div>
  );
}
