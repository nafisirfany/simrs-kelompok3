import React, { useEffect, useState } from 'react';
import {
  Siren,
  BedDouble,
  Stethoscope,
  Layers,
  FileText,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AccessDenied from '../components/AccessDenied.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

const TABS = [
  { id: 'IGD', label: 'Unit IGD', icon: Siren },
  { id: 'Rawat Inap', label: 'Unit Rawat Inap', icon: BedDouble },
  { id: 'Poliklinik', label: 'Unit Poliklinik', icon: Stethoscope },
  { id: 'SEMUA', label: 'Semua Unit', icon: Layers },
];

export default function UnitLayananPage() {
  const { role, currentUser, demoMode } = useAuth();
  const [activeTab, setActiveTab] = useState('IGD');
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [selectedVisit, setSelectedVisit] = useState(null);
  const [diagnosisInput, setDiagnosisInput] = useState('');
  const [klinisForm, setKlinisForm] = useState({
    golongan_darah: '-',
    riwayat_alergi: '',
    riwayat_penyakit_kronis: '',
  });
  const [saveMessage, setSaveMessage] = useState(null);
  const [rbacProbeResult, setRbacProbeResult] = useState(null);

  const canViewKunjungan = currentUser.permissions.viewKunjungan;
  const canEditClinical = currentUser.permissions.viewPasienKlinis;

  const loadVisits = async (tab = activeTab) => {
    if (!canViewKunjungan) return;
    setLoading(true);
    setError('');
    try {
      const qs = tab === 'SEMUA' ? '' : `?unit_layanan=${encodeURIComponent(tab)}`;
      const res = await apiRequest(`/kunjungan${qs}`);
      setVisits(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedVisit(null);
    setRbacProbeResult(null);
    loadVisits(activeTab);
  }, [activeTab, role]);

  if (!canViewKunjungan) {
    return (
      <AccessDenied
        moduleName="Pelayanan Pasien"
        reason="Halaman ini hanya tersedia untuk Petugas Pendaftaran, Dokter, Farmasi, dan Manajemen RS."
        allowedRolesLabel="Petugas Pendaftaran, Dokter, Petugas Farmasi, Manajemen RS"
      />
    );
  }

  const openClinicalModal = async (visit) => {
    setSelectedVisit(visit);
    setDiagnosisInput(visit.diagnosis || '');
    setSaveMessage(null);
    try {
      const res = await apiRequest(`/pasien/${visit.no_rm}/klinis`);
      setKlinisForm({
        golongan_darah: res.klinis?.golongan_darah || '-',
        riwayat_alergi: res.klinis?.riwayat_alergi || '',
        riwayat_penyakit_kronis: res.klinis?.riwayat_penyakit_kronis || '',
      });
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message });
    }
  };

  const handleSaveClinicalAndDiagnosis = async (e) => {
    e.preventDefault();
    if (!selectedVisit) return;
    setSaveMessage(null);
    try {
      await apiRequest(`/pasien/${selectedVisit.no_rm}/klinis`, {
        method: 'PUT',
        body: klinisForm,
      });
      if (diagnosisInput.trim()) {
        await apiRequest(`/kunjungan/${selectedVisit.id_kunjungan}/diagnosis`, {
          method: 'PATCH',
          body: { diagnosis: diagnosisInput.trim() },
        });
      }
      setSaveMessage({
        type: 'success',
        text: `Catatan medis pasien ${selectedVisit.nama_pasien} dan diagnosis kunjungan tersimpan.`,
      });
      loadVisits(activeTab);
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message });
    }
  };

  const handleProbeRestrictedEndpoint = async (noRm = 'RM001') => {
    try {
      const res = await apiRequest(`/pasien/${noRm}/klinis`);
      setRbacProbeResult({ status: 200, data: res });
    } catch (err) {
      setRbacProbeResult({
        status: err.status || 403,
        error: err.code,
        message: err.message,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="pt-1 pb-2 border-b-2 border-[#141414]">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#E12D26] mb-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E12D26] border border-[#141414] inline-block" />
          Layanan Medis &amp; Pemeriksaan
        </div>
        <SplitWordHeading
          text="Pelayanan Pasien per Unit"
          as="h1"
          className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#141414]"
        />
      </div>

      {/* Bauhaus Unit Tabs */}
      <MotionCard
        hoverLift={0}
        className="bg-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] p-1.5 inline-flex flex-wrap gap-1.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wide border transition-all ${
                isActive
                  ? 'bg-[#1446A0] text-white border-[#141414]'
                  : 'bg-[#F4F1EA] text-[#141414] border-transparent hover:border-[#141414]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </MotionCard>

      {demoMode && !canEditClinical && (
        <div className="bg-[#F5B800] border-2 border-[#141414] shadow-[4px_4px_0px_#141414] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-xs text-[#141414] font-medium">
            <strong>Mode Demo Penguji (Proteksi pasien_klinis):</strong> Peran{' '}
            <code>{role}</code> dilarang mengakses tabel medis sensitif <code>pasien_klinis</code>.
          </div>
          <button
            onClick={() => handleProbeRestrictedEndpoint(visits[0]?.no_rm || 'RM001')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 bg-[#E12D26] text-white border-2 border-[#141414] text-xs font-extrabold uppercase"
          >
            <ShieldAlert className="w-4 h-4" />
            Uji Blokir API pasien_klinis
          </button>
        </div>
      )}

      {demoMode && rbacProbeResult && (
        <div className="bg-[#141414] text-white border-2 border-[#141414] p-4 font-mono text-xs space-y-1">
          <div className="text-[#F5B800] font-bold">
            HTTP {rbacProbeResult.status} — GET /api/pasien/{visits[0]?.no_rm || 'RM001'}/klinis
          </div>
          <div>{JSON.stringify(rbacProbeResult)}</div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-[#E12D26] text-white border-2 border-[#141414] text-xs font-bold">
          {error}
        </div>
      )}

      <div className={`grid grid-cols-1 ${selectedVisit && canEditClinical ? 'lg:grid-cols-3' : ''} gap-6`}>
        <MotionCard
          delay={0.05}
          className={`bauhaus-card p-6 ${selectedVisit && canEditClinical ? 'lg:col-span-2' : ''}`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <SplitWordHeading
                text={
                  activeTab === 'SEMUA'
                    ? 'Daftar Kunjungan Seluruh Unit'
                    : `Daftar Pasien — Unit ${activeTab}`
                }
                as="h2"
                className="text-lg font-black uppercase tracking-tight text-[#141414]"
              />
              {demoMode ? (
                <p className="text-xs text-neutral-600 mt-0.5">
                  Ekspresi Fragmen:{' '}
                  <code className="text-[#1446A0] font-mono font-bold">
                    {activeTab === 'SEMUA'
                      ? 'kunjungan (Rekonstruksi ∪ dari 3 fragmen horizontal)'
                      : `σ_{unit_layanan='${activeTab}'}(kunjungan)`}
                  </code>
                </p>
              ) : (
                <p className="text-xs text-neutral-600">
                  Diurutkan berdasarkan waktu kunjungan terbaru
                </p>
              )}
            </div>
            <span className="px-3 py-1 bg-[#F5B800] border-2 border-[#141414] text-[#141414] text-xs font-black uppercase">
              {visits.length} Pasien
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-y-2 border-[#141414]">
                <tr>
                  <th className="py-3 px-3">No. Kunjungan</th>
                  <th className="py-3 px-3">Pasien</th>
                  {role !== 'petugas_farmasi' && <th className="py-3 px-3">Dokter</th>}
                  <th className="py-3 px-3">Unit</th>
                  {role !== 'petugas_farmasi' && <th className="py-3 px-3">Keluhan &amp; Diagnosis</th>}
                  {canEditClinical && <th className="py-3 px-3 text-right">Pemeriksaan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-600">
                      Memuat daftar kunjungan...
                    </td>
                  </tr>
                ) : visits.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-600">
                      Belum ada kunjungan pada unit {activeTab}.
                    </td>
                  </tr>
                ) : (
                  visits.map((v) => (
                    <tr key={v.id_kunjungan} className="hover:bg-[#FFFDF5] align-top">
                      <td className="py-3 px-3">
                        <div className="font-mono font-extrabold text-[#1446A0]">
                          {v.id_kunjungan}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {formatDateTime(v.tanggal_kunjungan)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#141414]">{v.nama_pasien}</div>
                        <div className="text-xs font-mono text-neutral-600">{v.no_rm}</div>
                      </td>
                      {role !== 'petugas_farmasi' && (
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#141414]">{v.nama_dokter}</div>
                          <div className="text-xs text-neutral-600">{v.spesialisasi}</div>
                        </td>
                      )}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 text-[11px] font-extrabold uppercase border border-[#141414] ${
                            v.unit_layanan === 'IGD'
                              ? 'bg-[#E12D26] text-white'
                              : v.unit_layanan === 'Rawat Inap'
                              ? 'bg-[#1446A0] text-white'
                              : 'bg-[#F5B800] text-[#141414]'
                          }`}
                        >
                          {v.unit_layanan}
                        </span>
                      </td>
                      {role !== 'petugas_farmasi' && (
                        <td className="py-3 px-3 max-w-xs">
                          <div className="text-xs text-neutral-800">
                            <span className="font-bold">Keluhan:</span> {v.keluhan_utama}
                          </div>
                          <div className="text-xs mt-1">
                            <span className="font-bold text-[#141414]">Diagnosis:</span>{' '}
                            {v.diagnosis ? (
                              <span className="text-[#1446A0] font-bold">{v.diagnosis}</span>
                            ) : (
                              <span className="italic text-neutral-500">Menunggu pemeriksaan</span>
                            )}
                          </div>
                          {canEditClinical && v.golongan_darah && (
                            <div className="mt-1.5 inline-flex items-center gap-2 text-[11px] bg-[#F4F1EA] border border-[#141414] px-2 py-0.5 font-bold">
                              <span>Gol: {v.golongan_darah}</span>
                              {v.riwayat_alergi && <span>• Alergi: {v.riwayat_alergi}</span>}
                            </div>
                          )}
                        </td>
                      )}
                      {canEditClinical && (
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => openClinicalModal(v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] hover:bg-[#1446A0] text-white border border-[#141414] text-xs font-extrabold uppercase"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Periksa
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </MotionCard>

        {/* Clinical & Diagnosis Panel (Only Dokter / Admin RS) */}
        {selectedVisit && canEditClinical && (
          <MotionCard className="bauhaus-card p-6 space-y-4 h-fit">
            <div className="flex items-center justify-between border-b-2 border-[#141414] pb-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1446A0]">
                  Catatan Medis &amp; Diagnosis
                </span>
                <h3 className="text-base font-black text-[#141414]">
                  {selectedVisit.nama_pasien} ({selectedVisit.no_rm})
                </h3>
              </div>
              <button
                onClick={() => setSelectedVisit(null)}
                className="text-xs font-bold uppercase px-2 py-1 border border-[#141414] bg-[#F4F1EA]"
              >
                Tutup
              </button>
            </div>

            {saveMessage && (
              <div
                className={`p-3 border-2 border-[#141414] text-xs font-bold ${
                  saveMessage.type === 'success'
                    ? 'bg-[#F5B800] text-[#141414]'
                    : 'bg-[#E12D26] text-white'
                }`}
              >
                {saveMessage.text}
              </div>
            )}

            <form onSubmit={handleSaveClinicalAndDiagnosis} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Diagnosis Dokter ({selectedVisit.id_kunjungan})
                </label>
                <input
                  type="text"
                  value={diagnosisInput}
                  onChange={(e) => setDiagnosisInput(e.target.value)}
                  placeholder="Tuliskan hasil diagnosis..."
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Golongan Darah
                </label>
                <select
                  value={klinisForm.golongan_darah}
                  onChange={(e) =>
                    setKlinisForm({ ...klinisForm, golongan_darah: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                >
                  <option value="-">Belum diketahui</option>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="AB">AB</option>
                  <option value="O">O</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Riwayat Alergi
                </label>
                <textarea
                  rows={2}
                  value={klinisForm.riwayat_alergi}
                  onChange={(e) =>
                    setKlinisForm({ ...klinisForm, riwayat_alergi: e.target.value })
                  }
                  placeholder="Misal: Alergi Penisilin"
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Riwayat Penyakit Kronis
                </label>
                <textarea
                  rows={2}
                  value={klinisForm.riwayat_penyakit_kronis}
                  onChange={(e) =>
                    setKlinisForm({ ...klinisForm, riwayat_penyakit_kronis: e.target.value })
                  }
                  placeholder="Misal: Hipertensi ringan"
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#1446A0] hover:bg-[#0F367D] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[3px_3px_0px_#141414]"
              >
                <Save className="w-4 h-4" />
                Simpan Catatan Medis
              </button>
            </form>
          </MotionCard>
        )}
      </div>
    </div>
  );
}
