import React, { useEffect, useState } from 'react';
import {
  Search,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  CalendarPlus,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AccessDenied from '../components/AccessDenied.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

export default function PendaftaranPage() {
  const { currentUser, demoMode } = useAuth();
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    nik: '',
    nama_pasien: '',
    tanggal_lahir: '',
    jenis_kelamin: 'L',
    alamat: '',
    no_telepon: '',
    kontak_darurat: '',
  });
  const [nikCheck, setNikCheck] = useState(null);
  const [checkingNik, setCheckingNik] = useState(false);
  const [patientMsg, setPatientMsg] = useState(null);

  const [visitForm, setVisitForm] = useState({
    no_rm: '',
    id_dokter: '',
    unit_layanan: 'Poliklinik',
    keluhan_utama: '',
  });
  const [visitMsg, setVisitMsg] = useState(null);

  const allowed = currentUser.permissions.pendaftaran;

  const loadData = async (query = '') => {
    if (!allowed) return;
    setLoading(true);
    try {
      const [pasienRes, dokterRes] = await Promise.all([
        apiRequest(`/pasien${query ? `?q=${encodeURIComponent(query)}` : ''}`),
        apiRequest('/dokter'),
      ]);
      setPatients(pasienRes.data || []);
      setDoctors(dokterRes.data || []);
      if (!visitForm.id_dokter && dokterRes.data?.length > 0) {
        setVisitForm((prev) => ({ ...prev, id_dokter: dokterRes.data[0].id_dokter }));
      }
      if (!visitForm.no_rm && pasienRes.data?.length > 0) {
        setVisitForm((prev) => ({ ...prev, no_rm: pasienRes.data[0].no_rm }));
      }
    } catch (err) {
      setPatientMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    const clean = form.nik.trim();
    if (!/^\d{16}$/.test(clean)) {
      setNikCheck(null);
      return;
    }

    const timer = setTimeout(async () => {
      setCheckingNik(true);
      try {
        const res = await apiRequest(`/pasien/check-nik/${clean}`);
        setNikCheck(res);
      } catch {
        setNikCheck(null);
      } finally {
        setCheckingNik(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [form.nik, allowed]);

  if (!allowed) {
    return (
      <AccessDenied
        moduleName="Pendaftaran Pasien"
        reason="Halaman ini hanya tersedia untuk Petugas Pendaftaran dan Manajemen RS."
        allowedRolesLabel="Petugas Pendaftaran, Manajemen RS"
      />
    );
  }

  const handleSearch = (e) => {
    e.preventDefault();
    loadData(searchTerm);
  };

  const handleCreatePatient = async (e) => {
    e.preventDefault();
    setPatientMsg(null);
    try {
      const res = await apiRequest('/pasien', {
        method: 'POST',
        body: form,
      });
      setPatientMsg({ type: 'success', text: res.message });
      setVisitForm((prev) => ({ ...prev, no_rm: res.data.no_rm }));
      setForm({
        nik: '',
        nama_pasien: '',
        tanggal_lahir: '',
        jenis_kelamin: 'L',
        alamat: '',
        no_telepon: '',
        kontak_darurat: '',
      });
      setNikCheck(null);
      loadData(searchTerm);
    } catch (err) {
      setPatientMsg({
        type: 'error',
        text: err.message,
        existingNoRm: err.payload?.existing_no_rm,
      });
    }
  };

  const handleCreateVisit = async (e) => {
    e.preventDefault();
    setVisitMsg(null);
    try {
      const res = await apiRequest('/kunjungan', {
        method: 'POST',
        body: visitForm,
      });
      setVisitMsg({ type: 'success', text: res.message });
      setVisitForm((prev) => ({ ...prev, keluhan_utama: '' }));
    } catch (err) {
      setVisitMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="pt-1 pb-2 border-b-2 border-[#141414]">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#1446A0] mb-1">
          <span className="w-2.5 h-2.5 bg-[#F5B800] border border-[#141414] inline-block" />
          Loket Admisi &amp; Rekam Medis
        </div>
        <SplitWordHeading
          text="Pendaftaran Pasien & Kunjungan"
          as="h1"
          className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#141414]"
        />
      </div>

      {demoMode && (
        <div className="bg-[#F5B800] border-2 border-[#141414] shadow-[4px_4px_0px_#141414] p-4 text-xs text-[#141414] font-medium">
          <strong>Info Penguji (Fragmen Vertikal P1):</strong> Halaman ini hanya mengakses tabel{' '}
          <code>pasien_identitas</code>. Kolom medis sensitif pada <code>pasien_klinis</code>{' '}
          terpisah dan diblokir untuk peran <code>petugas_daftar</code>.
        </div>
      )}

      {/* Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: New Patient */}
        <MotionCard delay={0.04} className="bauhaus-card p-6">
          <div className="flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-[#141414]">
            <div className="w-8 h-8 bg-[#1446A0] text-white border border-[#141414] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <SplitWordHeading
              text="Registrasi Pasien Baru"
              as="h2"
              className="text-lg font-black uppercase tracking-tight text-[#141414]"
            />
          </div>

          {patientMsg && (
            <div
              className={`mb-4 p-3.5 border-2 border-[#141414] text-xs font-bold flex items-start justify-between gap-3 ${
                patientMsg.type === 'success'
                  ? 'bg-[#F5B800] text-[#141414]'
                  : 'bg-[#E12D26] text-white'
              }`}
            >
              <span>{patientMsg.text}</span>
              {patientMsg.existingNoRm && (
                <button
                  type="button"
                  onClick={() =>
                    setVisitForm((prev) => ({ ...prev, no_rm: patientMsg.existingNoRm }))
                  }
                  className="shrink-0 px-2.5 py-1 bg-[#141414] text-white font-extrabold"
                >
                  Pakai {patientMsg.existingNoRm}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleCreatePatient} className="space-y-3.5 text-sm">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                Nomor Induk Kependudukan (NIK 16 Digit)
              </label>
              <input
                type="text"
                maxLength={16}
                required
                placeholder="Masukkan 16 digit NIK sesuai KTP"
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-mono font-bold"
              />
              {checkingNik && (
                <p className="text-xs text-neutral-600 mt-1">Memeriksa data pasien...</p>
              )}
              {nikCheck && nikCheck.exists && (
                <div className="mt-2 p-2.5 bg-[#F5B800] border-2 border-[#141414] text-xs text-[#141414] flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Pasien sudah terdaftar sebagai <strong>{nikCheck.pasien.nama_pasien}</strong>{' '}
                      (No. RM: <strong>{nikCheck.pasien.no_rm}</strong>).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setVisitForm((prev) => ({ ...prev, no_rm: nikCheck.pasien.no_rm }))
                    }
                    className="shrink-0 px-2.5 py-1 bg-[#141414] text-white font-extrabold"
                  >
                    Pilih {nikCheck.pasien.no_rm}
                  </button>
                </div>
              )}
              {nikCheck && !nikCheck.exists && (
                <p className="mt-1 text-xs font-bold text-[#1446A0] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> NIK valid dan belum terdaftar.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={form.nama_pasien}
                  onChange={(e) => setForm({ ...form, nama_pasien: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Tanggal Lahir
                </label>
                <input
                  type="date"
                  required
                  value={form.tanggal_lahir}
                  onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Kelamin
                </label>
                <select
                  value={form.jenis_kelamin}
                  onChange={(e) => setForm({ ...form, jenis_kelamin: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  No. Telepon
                </label>
                <input
                  type="text"
                  required
                  value={form.no_telepon}
                  onChange={(e) => setForm({ ...form, no_telepon: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Kontak Darurat
                </label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={form.kontak_darurat}
                  onChange={(e) => setForm({ ...form, kontak_darurat: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                Alamat Lengkap
              </label>
              <textarea
                rows={2}
                required
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#1446A0] hover:bg-[#0F367D] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[3px_3px_0px_#141414] transition-colors"
            >
              Simpan &amp; Buat Nomor Rekam Medis
            </button>
          </form>
        </MotionCard>

        {/* Form 2: Register Visit */}
        <MotionCard delay={0.1} className="bauhaus-card p-6">
          <div className="flex items-center gap-2.5 mb-4 pb-3 border-b-2 border-[#141414]">
            <div className="w-8 h-8 bg-[#E12D26] text-white border border-[#141414] flex items-center justify-center">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <SplitWordHeading
              text="Pendaftaran Kunjungan Unit"
              as="h2"
              className="text-lg font-black uppercase tracking-tight text-[#141414]"
            />
          </div>

          {visitMsg && (
            <div
              className={`mb-4 p-3.5 border-2 border-[#141414] text-xs font-bold ${
                visitMsg.type === 'success'
                  ? 'bg-[#F5B800] text-[#141414]'
                  : 'bg-[#E12D26] text-white'
              }`}
            >
              {visitMsg.text}
            </div>
          )}

          <form onSubmit={handleCreateVisit} className="space-y-3.5 text-sm">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                Pasien (Nomor Rekam Medis)
              </label>
              <select
                required
                value={visitForm.no_rm}
                onChange={(e) => setVisitForm({ ...visitForm, no_rm: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
              >
                <option value="">-- Pilih Pasien --</option>
                {patients.map((p) => (
                  <option key={p.no_rm} value={p.no_rm}>
                    {p.no_rm} — {p.nama_pasien} (NIK: {p.nik})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Unit Tujuan
                </label>
                <select
                  value={visitForm.unit_layanan}
                  onChange={(e) => setVisitForm({ ...visitForm, unit_layanan: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                >
                  <option value="IGD">IGD (Gawat Darurat)</option>
                  <option value="Poliklinik">Poliklinik Rawat Jalan</option>
                  <option value="Rawat Inap">Rawat Inap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Dokter Tujuan
                </label>
                <select
                  required
                  value={visitForm.id_dokter}
                  onChange={(e) => setVisitForm({ ...visitForm, id_dokter: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                >
                  <option value="">-- Pilih Dokter --</option>
                  {doctors.map((d) => (
                    <option key={d.id_dokter} value={d.id_dokter}>
                      {d.nama_dokter} ({d.spesialisasi})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                Keluhan Utama Pasien
              </label>
              <textarea
                rows={4}
                required
                placeholder="Catat keluhan utama yang disampaikan pasien saat mendaftar..."
                value={visitForm.keluhan_utama}
                onChange={(e) => setVisitForm({ ...visitForm, keluhan_utama: e.target.value })}
                className="w-full px-3.5 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-[#141414] hover:bg-[#E12D26] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[3px_3px_0px_#141414] transition-colors"
            >
              Daftarkan Kunjungan Pasien
            </button>
          </form>
        </MotionCard>
      </div>

      {/* Directory Search */}
      <MotionCard delay={0.14} className="bauhaus-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SplitWordHeading
            text="Daftar Pasien Terdaftar"
            as="h3"
            className="text-base font-black uppercase tracking-wider text-[#141414]"
          />
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#141414] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari NIK, No. RM, atau Nama..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-2 text-xs font-bold bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none w-64"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#141414] hover:bg-[#1446A0] text-white text-xs font-extrabold uppercase border-2 border-[#141414]"
            >
              Cari
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-y-2 border-[#141414]">
              <tr>
                <th className="py-3 px-3">No. RM</th>
                <th className="py-3 px-3">NIK</th>
                <th className="py-3 px-3">Nama Pasien</th>
                <th className="py-3 px-3">Tgl Lahir</th>
                <th className="py-3 px-3">JK</th>
                <th className="py-3 px-3">Telepon</th>
                <th className="py-3 px-3">Kontak Darurat</th>
                <th className="py-3 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-neutral-600">
                    Memuat data pasien...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-neutral-600">
                    Tidak ada data pasien ditemukan.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.no_rm} className="hover:bg-[#FFFDF5]">
                    <td className="py-2.5 px-3 font-mono font-extrabold text-[#1446A0]">
                      {p.no_rm}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-neutral-700">{p.nik}</td>
                    <td className="py-2.5 px-3 font-bold text-[#141414]">{p.nama_pasien}</td>
                    <td className="py-2.5 px-3 text-neutral-700">{p.tanggal_lahir}</td>
                    <td className="py-2.5 px-3">
                      {p.jenis_kelamin === 'L' ? 'Laki-laki' : 'Perempuan'}
                    </td>
                    <td className="py-2.5 px-3 text-neutral-700">{p.no_telepon}</td>
                    <td className="py-2.5 px-3 text-neutral-600">{p.kontak_darurat || '-'}</td>
                    <td className="py-2.5 px-3">
                      <button
                        onClick={() => setVisitForm((prev) => ({ ...prev, no_rm: p.no_rm }))}
                        className="text-xs font-extrabold uppercase text-[#1446A0] hover:underline"
                      >
                        Pilih Kunjungan
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </MotionCard>
    </div>
  );
}
