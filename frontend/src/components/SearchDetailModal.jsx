import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Stethoscope,
  Pill,
  BedDouble,
  Building2,
  UserCheck,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { apiRequest, formatRupiah, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const TYPE_META = {
  pasien: { label: 'Detail Pasien', icon: User, accent: 'bg-[#1446A0] text-white' },
  kunjungan: { label: 'Detail Kunjungan', icon: Stethoscope, accent: 'bg-[#141414] text-white' },
  obat: { label: 'Detail Obat Farmasi', icon: Pill, accent: 'bg-[#F5B800] text-[#141414]' },
  rawat_inap: { label: 'Detail Rawat Inap', icon: BedDouble, accent: 'bg-[#1446A0] text-white' },
  kamar: { label: 'Informasi Kamar', icon: Building2, accent: 'bg-[#F5B800] text-[#141414]' },
  dokter: { label: 'Profil Dokter', icon: UserCheck, accent: 'bg-[#141414] text-white' },
  resep: { label: 'Rincian Resep Obat', icon: FileText, accent: 'bg-[#E12D26] text-white' },
};

function InfoRow({ label, value, mono = false, highlight = false }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-neutral-200 last:border-b-0 text-xs">
      <span className="text-neutral-600 font-medium shrink-0">{label}</span>
      <span
        className={`text-right ${mono ? 'font-mono' : ''} ${
          highlight ? 'font-extrabold text-[#1446A0] text-sm' : 'font-bold text-[#141414]'
        }`}
      >
        {value ?? '-'}
      </span>
    </div>
  );
}

export default function SearchDetailModal({ selectedItem, onClose }) {
  const { role, currentUser } = useAuth();
  const [klinisDetail, setKlinisDetail] = useState(null);
  const [loadingExtra, setLoadingExtra] = useState(false);

  useEffect(() => {
    setKlinisDetail(null);
    if (!selectedItem) return;

    const canFetchKlinis = currentUser.permissions.viewPasienKlinis;
    if (selectedItem.kind === 'pasien' && canFetchKlinis && selectedItem.raw?.no_rm) {
      setLoadingExtra(true);
      apiRequest(`/pasien/${selectedItem.raw.no_rm}/klinis`)
        .then((res) => setKlinisDetail(res.klinis || null))
        .catch(() => setKlinisDetail(null))
        .finally(() => setLoadingExtra(false));
    }
  }, [selectedItem, currentUser.permissions.viewPasienKlinis]);

  useEffect(() => {
    if (!selectedItem) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedItem, onClose]);

  const meta = selectedItem ? TYPE_META[selectedItem.kind] || TYPE_META.pasien : null;
  const Icon = meta?.icon || User;
  const d = selectedItem?.raw || {};

  return (
    <AnimatePresence>
      {selectedItem && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#141414]/55 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            data-lenis-prevent
            className="bg-white max-w-lg w-full border-2 border-[#141414] shadow-[8px_8px_0px_#141414] overflow-hidden max-h-[88vh] flex flex-col"
          >
            {/* Color-Blocked Bauhaus Header */}
            <div className="px-6 py-4 border-b-2 border-[#141414] bg-[#F4F1EA] flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 border-2 border-[#141414] shadow-[2px_2px_0px_#141414] flex items-center justify-center shrink-0 ${meta.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 bg-white border border-[#141414] text-[#141414]">
                    {meta.label}
                  </span>
                  <h3 className="text-lg font-extrabold text-[#141414] truncate mt-1">
                    {selectedItem.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 bg-[#E12D26] border-2 border-[#141414] text-white flex items-center justify-center shrink-0 hover:opacity-90"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {selectedItem.kind === 'obat' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-[#1446A0] text-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                        Harga Satuan
                      </div>
                      <div className="text-xl font-extrabold mt-1">
                        {formatRupiah(d.harga_satuan)}
                      </div>
                      <div className="text-[11px] text-blue-100 mt-0.5">per {d.satuan}</div>
                    </div>
                    <div className="p-4 bg-[#F5B800] text-[#141414] border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase tracking-wider">
                        Stok Tersedia
                      </div>
                      <div className="text-xl font-extrabold mt-1">
                        {d.stok} {d.satuan}
                      </div>
                      <div className="text-[11px] font-extrabold mt-0.5">
                        {Number(d.stok) < 60 ? 'Stok Menipis (< 60)' : 'Stok Aman'}
                      </div>
                    </div>
                  </div>
                  <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                    <InfoRow label="Kode Obat" value={d.kode_obat} mono />
                    <InfoRow label="Nama Obat" value={d.nama_obat} />
                    <InfoRow label="Satuan Kemasan" value={d.satuan} />
                  </div>
                </>
              )}

              {selectedItem.kind === 'pasien' && (
                <>
                  <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                    <InfoRow label="No. Rekam Medis" value={d.no_rm} mono highlight />
                    <InfoRow label="Nama Pasien" value={d.nama_pasien} />
                    {role !== 'petugas_farmasi' && (
                      <>
                        <InfoRow label="NIK" value={d.nik} mono />
                        <InfoRow label="Tanggal Lahir" value={d.tanggal_lahir} />
                        <InfoRow
                          label="Jenis Kelamin"
                          value={
                            d.jenis_kelamin === 'L'
                              ? 'Laki-laki'
                              : d.jenis_kelamin === 'P'
                              ? 'Perempuan'
                              : '-'
                          }
                        />
                        <InfoRow label="No. Telepon" value={d.no_telepon} />
                        <InfoRow label="Kontak Darurat" value={d.kontak_darurat || '-'} />
                        <InfoRow label="Alamat" value={d.alamat} />
                      </>
                    )}
                  </div>

                  {currentUser.permissions.viewPasienKlinis && (
                    <div className="bg-white p-4 border-2 border-[#141414] shadow-[3px_3px_0px_#1446A0] space-y-1">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#1446A0] mb-2">
                        Catatan Medis Pasien
                      </div>
                      {loadingExtra ? (
                        <p className="text-xs text-neutral-600">Memuat catatan medis...</p>
                      ) : (
                        <>
                          <InfoRow
                            label="Golongan Darah"
                            value={klinisDetail?.golongan_darah || '-'}
                          />
                          <InfoRow
                            label="Riwayat Alergi"
                            value={klinisDetail?.riwayat_alergi || 'Tidak ada'}
                          />
                          <InfoRow
                            label="Penyakit Kronis"
                            value={klinisDetail?.riwayat_penyakit_kronis || 'Tidak ada'}
                          />
                        </>
                      )}
                    </div>
                  )}
                </>
              )}

              {selectedItem.kind === 'kunjungan' && (
                <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                  <InfoRow label="No. Kunjungan" value={d.id_kunjungan} mono highlight />
                  <InfoRow label="Unit Layanan" value={d.unit_layanan} />
                  <InfoRow label="Waktu Kunjungan" value={formatDateTime(d.tanggal_kunjungan)} />
                  <InfoRow label="Pasien" value={`${d.nama_pasien} (${d.no_rm})`} />
                  {role !== 'petugas_farmasi' && (
                    <>
                      <InfoRow
                        label="Dokter Pemeriksa"
                        value={`${d.nama_dokter || '-'}${d.spesialisasi ? ` (${d.spesialisasi})` : ''}`}
                      />
                      <InfoRow label="Keluhan Utama" value={d.keluhan_utama} />
                      <InfoRow label="Diagnosis" value={d.diagnosis || 'Menunggu pemeriksaan'} />
                    </>
                  )}
                  {currentUser.permissions.viewPasienKlinis && d.golongan_darah && (
                    <>
                      <InfoRow label="Golongan Darah" value={d.golongan_darah} />
                      <InfoRow label="Riwayat Alergi" value={d.riwayat_alergi || '-'} />
                    </>
                  )}
                </div>
              )}

              {selectedItem.kind === 'rawat_inap' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-[#1446A0] text-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase text-blue-100">
                        Tarif Berlaku
                      </div>
                      <div className="text-lg font-extrabold mt-1">
                        {formatRupiah(d.tarif_saat_inap)}
                      </div>
                      <div className="text-[11px] text-blue-100 mt-0.5">
                        per hari ({d.lama_inap} hari)
                      </div>
                    </div>
                    <div className="p-4 bg-[#F5B800] text-[#141414] border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase">Total Tagihan</div>
                      <div className="text-lg font-extrabold mt-1">
                        {formatRupiah(d.total_tagihan)}
                      </div>
                      <div className="text-[11px] font-bold mt-0.5">
                        Kamar + Obat ({formatRupiah(d.biaya_obat)})
                      </div>
                    </div>
                  </div>
                  <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                    <InfoRow label="No. Rawat Inap" value={d.id_rawat_inap} mono />
                    <InfoRow label="Pasien" value={`${d.nama_pasien} (${d.no_rm})`} />
                    <InfoRow label="Kamar" value={`${d.nama_kamar} (${d.kelas_kamar})`} />
                    <InfoRow label="Tanggal Masuk" value={formatDateTime(d.tanggal_masuk)} />
                    <InfoRow
                      label="Tanggal Pulang"
                      value={d.tanggal_keluar ? formatDateTime(d.tanggal_keluar) : 'Sedang Dirawat'}
                    />
                    <InfoRow label="Biaya Kamar" value={formatRupiah(d.biaya_kamar)} />
                    <InfoRow label="Biaya Obat" value={formatRupiah(d.biaya_obat)} />
                  </div>
                </>
              )}

              {selectedItem.kind === 'kamar' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-[#1446A0] text-white border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase text-blue-100">
                        Tarif Harian
                      </div>
                      <div className="text-lg font-extrabold mt-1">
                        {formatRupiah(d.tarif_harian)}
                      </div>
                      <div className="text-[11px] text-blue-100 mt-0.5">per hari</div>
                    </div>
                    <div className="p-4 bg-[#F5B800] text-[#141414] border-2 border-[#141414] shadow-[3px_3px_0px_#141414]">
                      <div className="text-[11px] font-bold uppercase">Status Kamar</div>
                      <div className="text-lg font-extrabold mt-1">{d.status_kamar}</div>
                      <div className="text-[11px] font-bold mt-0.5">{d.kelas_kamar}</div>
                    </div>
                  </div>
                  <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                    <InfoRow label="Kode Kamar" value={d.kode_kamar} mono />
                    <InfoRow label="Nama Kamar" value={d.nama_kamar} />
                    <InfoRow label="Kelas Perawatan" value={d.kelas_kamar} />
                  </div>
                </>
              )}

              {selectedItem.kind === 'dokter' && (
                <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                  <InfoRow label="ID Dokter" value={d.id_dokter} mono highlight />
                  <InfoRow label="Nama Dokter" value={d.nama_dokter} />
                  <InfoRow label="Spesialisasi" value={d.spesialisasi} />
                  <InfoRow label="No. STR" value={d.no_str} mono />
                  <InfoRow label="No. Telepon" value={d.no_telepon_dokter} />
                </div>
              )}

              {selectedItem.kind === 'resep' && (
                <>
                  <div className="bg-[#F4F1EA] p-4 border-2 border-[#141414]">
                    <InfoRow label="No. Resep" value={d.id_resep} mono highlight />
                    <InfoRow label="Status Resep" value={d.status_resep} />
                    <InfoRow label="Pasien" value={`${d.nama_pasien} (${d.no_rm})`} />
                    <InfoRow label="Dokter" value={d.nama_dokter} />
                    <InfoRow label="Unit / Kunjungan" value={`${d.unit_layanan} (${d.id_kunjungan})`} />
                    <InfoRow label="Tanggal Resep" value={formatDateTime(d.tanggal_resep)} />
                    <InfoRow
                      label="Total Biaya Resep"
                      value={formatRupiah(d.total_biaya_resep)}
                      highlight
                    />
                  </div>
                  {(d.items || []).length > 0 && (
                    <div className="border-2 border-[#141414] overflow-hidden">
                      <div className="bg-[#141414] text-white px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider">
                        Rincian Obat ({d.items.length} item)
                      </div>
                      <div className="divide-y divide-neutral-200 text-xs bg-white">
                        {d.items.map((it) => (
                          <div key={it.kode_obat} className="px-4 py-2.5 flex justify-between gap-3">
                            <div>
                              <div className="font-bold text-[#141414]">{it.nama_obat}</div>
                              <div className="text-[11px] text-neutral-600">
                                {it.jumlah_obat} {it.satuan} • {it.aturan_pakai}
                              </div>
                            </div>
                            <div className="font-extrabold text-[#141414] shrink-0">
                              {formatRupiah(it.subtotal)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-4 bg-[#F4F1EA] border-t-2 border-[#141414] flex justify-end">
              <button
                onClick={onClose}
                className="px-6 py-2 bg-[#141414] hover:bg-[#1446A0] text-white text-xs font-extrabold uppercase tracking-wider border-2 border-[#141414] transition-colors"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
