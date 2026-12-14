import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Settings,
  ChevronDown,
  LogOut,
  FlaskConical,
  Menu,
  X,
  User,
  Stethoscope,
  Pill,
  BedDouble,
  Building2,
  UserCheck,
  FileText,
  Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest, formatRupiah } from '../api/client.js';
import SearchDetailModal from './SearchDetailModal.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', canAccess: () => true },
  { id: 'pendaftaran', label: 'Pendaftaran', canAccess: (p) => p.pendaftaran },
  { id: 'unit-layanan', label: 'Pelayanan', canAccess: (p) => p.viewKunjungan },
  { id: 'rawat-inap', label: 'Kamar & Kasir', canAccess: (p) => p.viewRawatInap },
  { id: 'farmasi', label: 'Farmasi', canAccess: (p) => p.viewResep || p.manageObat },
  { id: 'laporan', label: 'Laporan', canAccess: (p) => p.viewLaporan },
];

export function BauhausLogoMark() {
  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      <span className="w-3.5 h-3.5 rounded-full bg-[#E12D26] border-2 border-[#141414]" />
      <span className="w-3.5 h-3.5 bg-[#1446A0] border-2 border-[#141414]" />
      <span className="w-3.5 h-3.5 rounded-full bg-[#F5B800] border-2 border-[#141414]" />
    </div>
  );
}

export default function Layout({ activePage, onNavigate, children }) {
  const { role, currentUser, switchRole, logout, roles, demoMode, setDemoMode } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedModalItem, setSelectedModalItem] = useState(null);

  const dropdownRef = useRef(null);
  const visibleNavItems = NAV_ITEMS.filter((item) => item.canAccess(currentUser.permissions));

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileOpen(false);
        setSettingsOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setSelectedModalItem(null);
    setSearchResults([]);
  }, [role]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const qLower = q.toLowerCase();
        const perms = currentUser.permissions;
        const canReadDokter = ['petugas_daftar', 'dokter', 'admin_rs'].includes(role);
        const canReadKamar = ['petugas_daftar', 'dokter', 'kasir_keuangan', 'admin_rs'].includes(role);

        const [pasienRes, kunjunganRes, obatRes, inapRes, kamarRes, dokterRes, resepRes] =
          await Promise.all([
            apiRequest(`/pasien?q=${encodeURIComponent(q)}`).catch(() => ({ data: [] })),
            perms.viewKunjungan
              ? apiRequest('/kunjungan').catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
            perms.manageObat || perms.createResep
              ? apiRequest(`/obat?q=${encodeURIComponent(q)}`).catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
            perms.viewRawatInap
              ? apiRequest('/rawat-inap').catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
            canReadKamar
              ? apiRequest('/kamar').catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
            canReadDokter
              ? apiRequest('/dokter').catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
            perms.viewResep
              ? apiRequest('/resep').catch(() => ({ data: [] }))
              : Promise.resolve({ data: [] }),
          ]);

        if (cancelled) return;

        const items = [];

        for (const ob of (obatRes.data || []).slice(0, 4)) {
          items.push({
            key: `obat-${ob.kode_obat}`,
            kind: 'obat',
            type: 'Obat',
            title: ob.nama_obat,
            subtitle: `${formatRupiah(ob.harga_satuan)} • Stok: ${ob.stok} ${ob.satuan}`,
            icon: Pill,
            raw: ob,
          });
        }

        for (const p of (pasienRes.data || []).slice(0, 4)) {
          items.push({
            key: `pasien-${p.no_rm}`,
            kind: 'pasien',
            type: 'Pasien',
            title: p.nama_pasien,
            subtitle: `${p.no_rm}${p.nik ? ` • NIK ${p.nik}` : ''}`,
            icon: User,
            raw: p,
          });
        }

        for (const k of (kunjunganRes.data || [])
          .filter(
            (row) =>
              String(row.id_kunjungan || '').toLowerCase().includes(qLower) ||
              String(row.nama_pasien || '').toLowerCase().includes(qLower) ||
              String(row.no_rm || '').toLowerCase().includes(qLower) ||
              String(row.unit_layanan || '').toLowerCase().includes(qLower) ||
              String(row.keluhan_utama || '').toLowerCase().includes(qLower) ||
              String(row.diagnosis || '').toLowerCase().includes(qLower)
          )
          .slice(0, 4)) {
          items.push({
            key: `kunjungan-${k.id_kunjungan}`,
            kind: 'kunjungan',
            type: `Kunjungan ${k.unit_layanan}`,
            title: `${k.id_kunjungan} — ${k.nama_pasien}`,
            subtitle: k.diagnosis || k.keluhan_utama || k.no_rm,
            icon: Stethoscope,
            raw: k,
          });
        }

        for (const km of (kamarRes.data || [])
          .filter(
            (row) =>
              String(row.kode_kamar || '').toLowerCase().includes(qLower) ||
              String(row.nama_kamar || '').toLowerCase().includes(qLower) ||
              String(row.kelas_kamar || '').toLowerCase().includes(qLower) ||
              String(row.status_kamar || '').toLowerCase().includes(qLower)
          )
          .slice(0, 3)) {
          items.push({
            key: `kamar-${km.kode_kamar}`,
            kind: 'kamar',
            type: 'Kamar',
            title: `${km.nama_kamar} (${km.kelas_kamar})`,
            subtitle: `${formatRupiah(km.tarif_harian)}/hari • Status: ${km.status_kamar}`,
            icon: Building2,
            raw: km,
          });
        }

        for (const ri of (inapRes.data || [])
          .filter(
            (row) =>
              String(row.id_rawat_inap || '').toLowerCase().includes(qLower) ||
              String(row.nama_pasien || '').toLowerCase().includes(qLower) ||
              String(row.nama_kamar || '').toLowerCase().includes(qLower) ||
              String(row.no_rm || '').toLowerCase().includes(qLower)
          )
          .slice(0, 3)) {
          items.push({
            key: `inap-${ri.id_rawat_inap}`,
            kind: 'rawat_inap',
            type: 'Rawat Inap',
            title: `${ri.nama_pasien} — ${ri.nama_kamar}`,
            subtitle: `${ri.id_rawat_inap} • Total: ${formatRupiah(ri.total_tagihan)}`,
            icon: BedDouble,
            raw: ri,
          });
        }

        for (const dr of (dokterRes.data || [])
          .filter(
            (row) =>
              String(row.id_dokter || '').toLowerCase().includes(qLower) ||
              String(row.nama_dokter || '').toLowerCase().includes(qLower) ||
              String(row.spesialisasi || '').toLowerCase().includes(qLower)
          )
          .slice(0, 3)) {
          items.push({
            key: `dokter-${dr.id_dokter}`,
            kind: 'dokter',
            type: 'Dokter',
            title: dr.nama_dokter,
            subtitle: `${dr.spesialisasi} • ${dr.no_str}`,
            icon: UserCheck,
            raw: dr,
          });
        }

        for (const rs of (resepRes.data || [])
          .filter(
            (row) =>
              String(row.id_resep || '').toLowerCase().includes(qLower) ||
              String(row.nama_pasien || '').toLowerCase().includes(qLower) ||
              String(row.status_resep || '').toLowerCase().includes(qLower)
          )
          .slice(0, 3)) {
          items.push({
            key: `resep-${rs.id_resep}`,
            kind: 'resep',
            type: 'Resep',
            title: `${rs.id_resep} — ${rs.nama_pasien}`,
            subtitle: `${rs.status_resep} • ${formatRupiah(rs.total_biaya_resep)}`,
            icon: FileText,
            raw: rs,
          });
        }

        setSearchResults(items);
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, role, currentUser.permissions]);

  const handleOpenItemModal = (item) => {
    setSelectedModalItem(item);
    setSearchOpen(false);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchResults.length > 0) {
      e.preventDefault();
      handleOpenItemModal(searchResults[0]);
    } else if (e.key === 'Escape') {
      setSearchOpen(false);
    }
  };

  const initials = currentUser.staffName
    .split(' ')
    .filter((w) => !w.includes('.'))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen text-[#141414]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        {/* Top Bauhaus Geometric Bar — single aligned row on desktop */}
        <header
          ref={dropdownRef}
          className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 sticky top-3 z-30"
        >
          {/* Left Navigation Frame */}
          <div className="flex items-center gap-1.5 bg-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] px-2.5 h-[46px] min-w-0">
            <button
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2 pr-2.5 py-1 border-r-2 border-[#141414] hover:opacity-80 transition-opacity shrink-0"
            >
              <BauhausLogoMark />
              <span className="font-black text-xs xl:text-sm uppercase tracking-wider text-[#141414]">
                SIMRS
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 pl-0.5">
              {visibleNavItems.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onNavigate(item.id)}
                    className={`relative px-2.5 xl:px-3.5 py-1.5 text-[11px] xl:text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-colors ${
                      isActive ? 'text-white' : 'text-[#141414] hover:bg-[#F4F1EA]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-nav-bauhaus"
                        transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                        className="absolute inset-0 bg-[#1446A0] border border-[#141414]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-[#141414] hover:bg-[#F4F1EA]"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Right Controls: Global Search (Modal), Settings, Profile — aligned same height */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <div className="relative">
              <div className="flex items-center gap-2 bg-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] px-3 h-[46px] focus-within:bg-[#FFFDF5] w-40 sm:w-48 lg:w-44 xl:w-56">
                <Search className="w-4 h-4 text-[#141414] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={handleSearchKeyDown}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Cari obat, pasien, kamar..."
                  className="bg-transparent text-xs font-medium text-[#141414] placeholder:text-neutral-400 focus:outline-none w-full"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    className="text-neutral-500 hover:text-[#E12D26]"
                    title="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <AnimatePresence>
                {searchOpen && searchQuery.trim().length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border-2 border-[#141414] shadow-[6px_6px_0px_#141414] p-2 z-50 max-h-96 overflow-y-auto"
                  >
                    <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-neutral-500 border-b border-[#141414]/15 flex items-center justify-between">
                      <span>Pilih untuk Lihat Detail</span>
                      {searchLoading && <span className="text-[#1446A0]">Mencari...</span>}
                    </div>

                    {!searchLoading && searchResults.length === 0 ? (
                      <div className="px-3 py-6 text-center text-xs text-neutral-600">
                        Tidak ada data yang cocok dengan &ldquo;{searchQuery}&rdquo;.
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-200 mt-1">
                        {searchResults.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => handleOpenItemModal(item)}
                              className="w-full text-left px-3 py-2.5 hover:bg-[#F5B800]/20 transition-colors flex items-center justify-between gap-3 group"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 bg-[#141414] text-white group-hover:bg-[#1446A0] flex items-center justify-center shrink-0 transition-colors">
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-[#141414] truncate">
                                      {item.title}
                                    </span>
                                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-[#F4F1EA] border border-[#141414] text-[#141414] shrink-0">
                                      {item.type}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-neutral-600 truncate">
                                    {item.subtitle}
                                  </div>
                                </div>
                              </div>
                              <Eye className="w-3.5 h-3.5 text-neutral-400 group-hover:text-[#141414] shrink-0" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Settings Gear Square */}
            <div className="relative">
              <button
                onClick={() => {
                  setSettingsOpen(!settingsOpen);
                  setProfileOpen(false);
                  setSearchOpen(false);
                }}
                className={`w-[46px] h-[46px] border-2 border-[#141414] shadow-[4px_4px_0px_#141414] flex items-center justify-center transition-colors ${
                  demoMode
                    ? 'bg-[#F5B800] text-[#141414]'
                    : 'bg-white text-[#141414] hover:bg-[#F4F1EA]'
                }`}
                title="Pengaturan Tampilan"
              >
                <Settings className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {settingsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-64 bg-white border-2 border-[#141414] shadow-[6px_6px_0px_#141414] p-3 z-40 space-y-2"
                  >
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#141414]">
                      Pengaturan Sistem
                    </div>
                    <button
                      onClick={() => setDemoMode(!demoMode)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold border-2 border-[#141414] transition-colors ${
                        demoMode ? 'bg-[#F5B800] text-[#141414]' : 'bg-[#F4F1EA] text-[#141414]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <FlaskConical className="w-3.5 h-3.5" />
                        Mode Penguji SBD
                      </span>
                      <span>{demoMode ? 'ON' : 'OFF'}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Block */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setSettingsOpen(false);
                  setSearchOpen(false);
                }}
                className="flex items-center gap-2 bg-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] pl-1.5 pr-2.5 h-[46px] hover:bg-[#FFFDF5] transition-colors"
              >
                <div
                  className={`w-7 h-7 rounded-full border-2 border-[#141414] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 ${currentUser.avatarBg}`}
                >
                  {initials || 'RS'}
                </div>
                <div className="hidden sm:block text-left leading-tight max-w-[140px] xl:max-w-[175px]">
                  <div className="text-xs font-extrabold text-[#141414] truncate">
                    {currentUser.staffName}
                  </div>
                  <div className="text-[10px] font-medium text-neutral-600 truncate">
                    {currentUser.staffTitle}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#141414] shrink-0" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-72 bg-white border-2 border-[#141414] shadow-[6px_6px_0px_#141414] p-2 z-40 space-y-1"
                  >
                    <div className="px-3 py-2 border-b-2 border-[#141414]">
                      <div className="text-xs font-extrabold text-[#141414]">
                        {currentUser.staffName}
                      </div>
                      <div className="text-[11px] text-neutral-600">{currentUser.unit}</div>
                    </div>

                    <div className="px-3 pt-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-neutral-500">
                      Ganti Akun Staf
                    </div>
                    {roles.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          switchRole(r.id);
                          setProfileOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between border transition-colors ${
                          r.id === role
                            ? 'bg-[#1446A0] text-white border-[#141414] font-bold'
                            : 'text-[#141414] border-transparent hover:bg-[#F4F1EA]'
                        }`}
                      >
                        <div>
                          <div>{r.staffName}</div>
                          <div
                            className={`text-[10px] font-normal ${
                              r.id === role ? 'text-blue-100' : 'text-neutral-500'
                            }`}
                          >
                            {r.label}
                          </div>
                        </div>
                        {r.id === role && (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#F5B800] border border-[#141414]" />
                        )}
                      </button>
                    ))}

                    <div className="pt-1 border-t-2 border-[#141414]">
                      <button
                        onClick={() => {
                          setProfileOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-extrabold text-[#E12D26] hover:bg-red-50 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Keluar ke Layar Login
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="w-full lg:hidden bg-white border-2 border-[#141414] shadow-[4px_4px_0px_#141414] p-2 flex flex-wrap gap-1.5"
              >
                {visibleNavItems.map((item) => {
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onNavigate(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`px-3.5 py-1.5 text-xs font-bold uppercase border border-[#141414] ${
                        isActive ? 'bg-[#1446A0] text-white' : 'bg-[#F4F1EA] text-[#141414]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="pb-12">{children}</main>
      </div>

      <SearchDetailModal
        selectedItem={selectedModalItem}
        onClose={() => setSelectedModalItem(null)}
      />
    </div>
  );
}
