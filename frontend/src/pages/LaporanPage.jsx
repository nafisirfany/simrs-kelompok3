import React, { useEffect, useState } from 'react';
import { BarChart3, RefreshCw, Database } from 'lucide-react';
import { apiRequest, formatRupiah } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AccessDenied from '../components/AccessDenied.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

const REPORT_DEFS = [
  {
    id: 'kunjungan-igd',
    shortLabel: '1. Rekap Kunjungan Unit IGD',
    category: 'Pelayanan IGD',
    operator: 'Seleksi & Proyeksi (σ, π)',
  },
  {
    id: 'kunjungan-dokter',
    shortLabel: '2. Kunjungan & Dokter Pemeriksa',
    category: 'Kinerja Medis',
    operator: 'Natural Join Dua Relasi (⋈)',
  },
  {
    id: 'audit-tarif',
    shortLabel: '3. Audit Selisih Tarif Kamar',
    category: 'Audit Keuangan',
    operator: 'Theta Join Bukan Kesamaan (⋈_θ)',
  },
  {
    id: 'pasien-igd-atau-inap',
    shortLabel: '4. Pasien IGD / Rawat Inap',
    category: 'Statistik Pasien',
    operator: 'Operasi Union (∪)',
  },
  {
    id: 'pasien-belum-inap',
    shortLabel: '5. Pasien Rawat Jalan Saja',
    category: 'Statistik Pasien',
    operator: 'Set Difference (−)',
  },
  {
    id: 'pasien-poli-dan-igd',
    shortLabel: '6. Pasien Poliklinik & IGD',
    category: 'Evaluasi Klinis',
    operator: 'Set Intersection (∩)',
  },
];

function formatCellValue(key, val) {
  if (val === null || val === undefined) return '-';
  if (key.includes('tarif') || key.includes('selisih') || key.includes('harga')) {
    return formatRupiah(val);
  }
  return String(val);
}

export default function LaporanPage() {
  const { role, currentUser, demoMode } = useAuth();
  const [selectedReport, setSelectedReport] = useState(REPORT_DEFS[0].id);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const allowed = currentUser.permissions.viewLaporan;

  const loadReport = async (reportId = selectedReport) => {
    if (!allowed) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/laporan/${reportId}`);
      setReportData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(selectedReport);
  }, [selectedReport, role]);

  if (!allowed) {
    return (
      <AccessDenied
        moduleName="Laporan Manajemen RS"
        reason="Laporan eksekutif rumah sakit hanya tersedia untuk Manajemen / Direktur RS."
        allowedRolesLabel="Manajemen / Admin RS"
      />
    );
  }

  const rows = reportData?.data || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  const currentDef = REPORT_DEFS.find((r) => r.id === selectedReport);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1 pb-2 border-b-2 border-[#141414]">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#1446A0] mb-1">
            <span className="w-2.5 h-2.5 bg-[#1446A0] border border-[#141414] inline-block" />
            Rekapitulasi &amp; Audit Eksekutif
          </div>
          <SplitWordHeading
            text="Laporan Manajemen Rumah Sakit"
            as="h1"
            className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#141414]"
          />
        </div>
        <button
          onClick={() => loadReport(selectedReport)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414] text-xs font-extrabold uppercase text-[#141414] hover:bg-[#F5B800]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      </div>

      {/* 6 Bauhaus Selector Blocks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_DEFS.map((rep, idx) => {
          const isActive = selectedReport === rep.id;
          return (
            <MotionCard
              key={rep.id}
              delay={idx * 0.04}
              className={`border-2 border-[#141414] transition-all ${
                isActive
                  ? 'bg-[#1446A0] text-white shadow-[4px_4px_0px_#141414]'
                  : 'bg-white text-[#141414] shadow-[3px_3px_0px_#141414] hover:bg-[#F5B800]'
              }`}
            >
              <button
                onClick={() => setSelectedReport(rep.id)}
                className="w-full h-full text-left p-4"
              >
                <div
                  className={`text-[10px] font-extrabold uppercase tracking-widest ${
                    isActive ? 'text-[#F5B800]' : 'text-[#1446A0]'
                  }`}
                >
                  {demoMode ? rep.operator : rep.category}
                </div>
                <div className="font-black text-sm mt-1">{rep.shortLabel}</div>
              </button>
            </MotionCard>
          );
        })}
      </div>

      {error && (
        <div className="p-4 bg-[#E12D26] text-white border-2 border-[#141414] text-xs font-bold">
          {error}
        </div>
      )}

      {/* Report Output */}
      <MotionCard delay={0.12} className="bauhaus-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[#141414] pb-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#1446A0]" />
              <SplitWordHeading
                text={demoMode ? reportData?.judul || currentDef?.shortLabel : currentDef?.shortLabel}
                as="h3"
                className="text-lg font-black uppercase tracking-tight text-[#141414]"
              />
            </div>
            {reportData?.tujuan_bisnis && (
              <p className="text-xs text-neutral-700 font-medium">{reportData.tujuan_bisnis}</p>
            )}
            {demoMode && reportData?.aljabar_relasional && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#F4F1EA] border border-[#141414] text-[#141414] font-mono text-xs mt-1">
                <Database className="w-3.5 h-3.5 text-[#1446A0] shrink-0" />
                <span>{reportData.aljabar_relasional}</span>
              </div>
            )}
          </div>
          <span className="px-3 py-1 bg-[#F5B800] border-2 border-[#141414] text-[#141414] text-xs font-black uppercase shrink-0">
            {rows.length} Data
          </span>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-neutral-600">Memuat data laporan...</div>
          ) : rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-600">
              Tidak ada data untuk laporan ini.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-y-2 border-[#141414]">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="py-3 px-3 whitespace-nowrap">
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#FFFDF5]">
                    {columns.map((col) => (
                      <td key={col} className="py-2.5 px-3 whitespace-nowrap text-neutral-800">
                        {formatCellValue(col, row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </MotionCard>
    </div>
  );
}
