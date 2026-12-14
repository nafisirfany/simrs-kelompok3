import React, { useState } from 'react';
import {
  LogIn,
  UserCheck,
  Building2,
  Stethoscope,
  Pill,
  Receipt,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';
import { BauhausLogoMark } from '../components/Layout.jsx';

const ROLE_ICONS = {
  petugas_daftar: ClipboardList,
  dokter: Stethoscope,
  petugas_farmasi: Pill,
  kasir_keuangan: Receipt,
  admin_rs: Building2,
};

export default function LoginPage() {
  const { roles, loginAs, switching } = useAuth();
  const [selectedRole, setSelectedRole] = useState('admin_rs');
  const [password, setPassword] = useState('••••••••');

  const activeProfile = roles.find((r) => r.id === selectedRole) || roles[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    await loginAs(selectedRole);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <MotionCard
        hoverLift={0}
        className="max-w-5xl w-full bg-white border-2 border-[#141414] shadow-[8px_8px_0px_#141414] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Bauhaus Geometric Composition Panel */}
        <div className="lg:col-span-5 bg-[#141414] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden border-b-2 lg:border-b-0 lg:border-r-2 border-[#141414]">
          {/* Pure Bauhaus Geometric Shapes */}
          <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#E12D26] border-2 border-white/20 pointer-events-none" />
          <div className="absolute bottom-14 -right-6 w-24 h-24 bg-[#F5B800] pointer-events-none" />
          <div className="absolute bottom-0 right-16 w-20 h-20 rounded-tl-full bg-[#1446A0] pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-3 bg-white text-[#141414] px-3.5 py-2 border-2 border-[#141414] shadow-[3px_3px_0px_#F5B800]">
              <BauhausLogoMark />
              <span className="font-black text-sm uppercase tracking-wider">SIMRS MEDIKA</span>
            </div>

            <div className="space-y-3 pt-4">
              <SplitWordHeading
                text="Portal Pelayanan Terpadu Rumah Sakit"
                as="h1"
                className="text-2xl sm:text-3xl font-black leading-tight uppercase tracking-tight text-white"
              />
              <p className="text-sm text-neutral-300 leading-relaxed">
                Masuk sesuai unit kerja Anda untuk mengelola pendaftaran pasien, pemeriksaan medis
                IGD &amp; Poliklinik, rawat inap, kasir, hingga layanan farmasi.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-10 pt-5 border-t border-white/20 space-y-1 text-xs text-neutral-300 max-w-xs">
            <div className="font-extrabold uppercase tracking-wider text-[#F5B800]">
              Akses Sesuai Peran Staf
            </div>
            <p>
              Menu dan informasi pasien disesuaikan otomatis dengan tanggung jawab unit kerja
              masing-masing.
            </p>
          </div>
        </div>

        {/* Right Staff Login Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 space-y-6 bg-white">
          <div>
            <SplitWordHeading
              text="Masuk ke Akun Staf"
              as="h2"
              className="text-xl font-black uppercase tracking-tight text-[#141414]"
            />
            <p className="text-sm text-neutral-600 mt-1">
              Pilih profil pegawai di bawah ini untuk melihat dashboard dari sudut pandang
              pengguna aslinya.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {roles.map((r) => {
              const Icon = ROLE_ICONS[r.id] || UserCheck;
              const isSelected = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRole(r.id)}
                  className={`text-left p-3 border-2 border-[#141414] transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'bg-[#F5B800] shadow-[3px_3px_0px_#141414] -translate-x-0.5 -translate-y-0.5'
                      : 'bg-[#F4F1EA] hover:bg-white'
                  }`}
                >
                  <div
                    className={`w-9 h-9 border-2 border-[#141414] text-white flex items-center justify-center shrink-0 ${r.avatarBg}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#141414] truncate">
                      {r.staffName}
                    </div>
                    <div className="text-[11px] font-bold text-[#1446A0] truncate">
                      {r.staffTitle}
                    </div>
                    <div className="text-[10px] text-neutral-700 truncate mt-0.5">{r.unit}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-3 border-t-2 border-[#141414]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  ID Pengguna
                </label>
                <input
                  type="text"
                  readOnly
                  value={activeProfile.username}
                  className="w-full px-3.5 py-2.5 bg-[#F4F1EA] border-2 border-[#141414] text-[#141414] font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Kata Sandi
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F4F1EA] border-2 border-[#141414] text-[#141414]"
                />
              </div>
            </div>

            <div className="p-3 bg-[#F4F1EA] border-2 border-[#141414] text-xs text-neutral-800">
              <span className="font-extrabold uppercase">Lingkup Tugas:</span>{' '}
              {activeProfile.shortDesc}
            </div>

            <button
              type="submit"
              disabled={switching}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#1446A0] hover:bg-[#0F367D] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[4px_4px_0px_#141414] transition-all active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0px_#141414] disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {switching ? 'Memasuki Sistem...' : `Masuk sebagai ${activeProfile.staffName}`}
            </button>
          </form>
        </div>
      </MotionCard>
    </div>
  );
}
