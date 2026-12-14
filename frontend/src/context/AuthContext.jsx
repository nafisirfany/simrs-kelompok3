import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest, setApiRole } from '../api/client.js';

export const ROLE_CATALOG = {
  petugas_daftar: {
    id: 'petugas_daftar',
    username: 'admisi',
    staffName: 'Siti Rahmawati',
    staffTitle: 'Staf Admisi & Pendaftaran',
    unit: 'Loket Pendaftaran & Rekam Medis',
    label: 'Petugas Pendaftaran',
    shortDesc: 'Pendaftaran pasien baru, pengecekan NIK, dan registrasi antrean kunjungan unit.',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-300',
    avatarBg: 'bg-[#1446A0]',
    permissions: {
      viewDashboard: true,
      pendaftaran: true,
      viewKunjungan: true,
      createKunjungan: true,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: false,
      checkinRawatInap: false,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: false,
      createResep: false,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  dokter: {
    id: 'dokter',
    username: 'dokter',
    staffName: 'dr. Andi Wijaya, Sp.PD',
    staffTitle: 'Dokter Spesialis Penyakit Dalam',
    unit: 'Poliklinik, IGD & Rawat Inap',
    label: 'Dokter',
    shortDesc: 'Pemeriksaan pasien, pencatatan riwayat medis, diagnosis, peresepan, dan rujukan inap.',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    avatarBg: 'bg-[#141414]',
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: true,
      createKunjungan: false,
      editDiagnosis: true,
      viewPasienKlinis: true,
      editPasienKlinis: true,
      viewRawatInap: true,
      checkinRawatInap: true,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: true,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  petugas_farmasi: {
    id: 'petugas_farmasi',
    username: 'farmasi',
    staffName: 'Apt. Dewi Lestari, S.Farm',
    staffTitle: 'Apoteker Penanggung Jawab',
    unit: 'Instalasi Farmasi Rumah Sakit',
    label: 'Petugas Farmasi',
    shortDesc: 'Penyiapan resep masuk, penyerahan obat ke pasien, dan pengelolaan stok obat.',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    avatarBg: 'bg-[#E12D26]',
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: true,
      createKunjungan: false,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: false,
      checkinRawatInap: false,
      checkoutRawatInap: false,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: false,
      processResep: true,
      manageObat: true,
      simulasiKonkurensi: true,
      viewLaporan: false,
    },
  },
  kasir_keuangan: {
    id: 'kasir_keuangan',
    username: 'kasir',
    staffName: 'Hendra Pratama, S.E.',
    staffTitle: 'Staf Kasir & Penagihan',
    unit: 'Bagian Keuangan & Kasir Rawat Inap',
    label: 'Kasir / Keuangan',
    shortDesc: 'Proses kepulangan pasien rawat inap, perhitungan tagihan, dan pencetakan kuitansi.',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    avatarBg: 'bg-[#1446A0]',
    permissions: {
      viewDashboard: true,
      pendaftaran: false,
      viewKunjungan: false,
      createKunjungan: false,
      editDiagnosis: false,
      viewPasienKlinis: false,
      editPasienKlinis: false,
      viewRawatInap: true,
      checkinRawatInap: false,
      checkoutRawatInap: true,
      manageMasterKamar: false,
      manageMasterDokter: false,
      viewResep: true,
      createResep: false,
      processResep: false,
      manageObat: false,
      simulasiKonkurensi: false,
      viewLaporan: false,
    },
  },
  admin_rs: {
    id: 'admin_rs',
    username: 'admin',
    staffName: 'Dr. Surya Wijaya, MARS',
    staffTitle: 'Manajemen / Direktur RS',
    unit: 'Manajemen Operasional & Laporan',
    label: 'Manajemen / Admin RS',
    shortDesc: 'Pengawasan seluruh unit pelayanan, pengaturan tarif kamar, dan laporan eksekutif.',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-300',
    avatarBg: 'bg-[#141414]',
    permissions: {
      viewDashboard: true,
      pendaftaran: true,
      viewKunjungan: true,
      createKunjungan: true,
      editDiagnosis: true,
      viewPasienKlinis: true,
      editPasienKlinis: true,
      viewRawatInap: true,
      checkinRawatInap: true,
      checkoutRawatInap: true,
      manageMasterKamar: true,
      manageMasterDokter: true,
      viewResep: true,
      createResep: true,
      processResep: true,
      manageObat: true,
      simulasiKonkurensi: true,
      viewLaporan: true,
    },
  },
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [role, setRoleState] = useState('petugas_daftar');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    setApiRole(role);
  }, [role]);

  const switchRole = async (newRole) => {
    if (!ROLE_CATALOG[newRole]) return;
    setSwitching(true);
    setApiRole(newRole);
    setRoleState(newRole);
    setIsAuthenticated(true);
    try {
      await apiRequest('/auth/switch-role', {
        method: 'POST',
        body: { role: newRole },
      });
    } catch {
      // Fallback gracefully if backend is starting up
    } finally {
      setSwitching(false);
    }
  };

  const loginAs = async (roleId) => {
    await switchRole(roleId);
  };

  const logout = () => {
    setIsAuthenticated(false);
  };

  const currentUser = ROLE_CATALOG[role];

  return (
    <AuthContext.Provider
      value={{
        role,
        currentUser,
        isAuthenticated,
        demoMode,
        setDemoMode,
        loginAs,
        logout,
        switchRole,
        switching,
        roles: Object.values(ROLE_CATALOG),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
