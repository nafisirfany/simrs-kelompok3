import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  Receipt,
  LogIn,
  LogOut,
  DollarSign,
  ShieldCheck,
  Printer,
} from 'lucide-react';
import { apiRequest, formatRupiah, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import AccessDenied from '../components/AccessDenied.jsx';
import MotionCard from '../components/MotionCard.jsx';
import SplitWordHeading from '../components/SplitWordHeading.jsx';

export default function RawatInapKasirPage() {
  const { role, currentUser, demoMode } = useAuth();
  const [inapList, setInapList] = useState([]);
  const [kamarList, setKamarList] = useState([]);
  const [kunjunganList, setKunjunganList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const [checkinForm, setCheckinForm] = useState({
    id_kunjungan: '',
    kode_kamar: '',
  });

  const [tarifDemo, setTarifDemo] = useState({
    kode_kamar: 'KM101',
    tarif_harian: '',
  });

  const [invoice, setInvoice] = useState(null);

  const allowed = currentUser.permissions.viewRawatInap;
  const canCheckin = currentUser.permissions.checkinRawatInap;
  const canCheckout = currentUser.permissions.checkoutRawatInap;
  const canEditMasterKamar = currentUser.permissions.manageMasterKamar;

  const loadData = async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const promises = [apiRequest('/rawat-inap'), apiRequest('/kamar')];
      if (currentUser.permissions.viewKunjungan) {
        promises.push(apiRequest('/kunjungan'));
      }
      const [inapRes, kamarRes, kunjunganRes] = await Promise.all(promises);
      setInapList(inapRes.data || []);
      const rooms = kamarRes.data || [];
      setKamarList(rooms);

      const availableRooms = rooms.filter((k) => k.status_kamar === 'Tersedia');
      if (availableRooms.length > 0) {
        setCheckinForm((prev) => ({
          ...prev,
          kode_kamar: prev.kode_kamar || availableRooms[0].kode_kamar,
        }));
      }

      if (rooms.length > 0 && !tarifDemo.tarif_harian) {
        const defaultRoom = rooms.find((r) => r.kode_kamar === tarifDemo.kode_kamar) || rooms[0];
        setTarifDemo({
          kode_kamar: defaultRoom.kode_kamar,
          tarif_harian: String(defaultRoom.tarif_harian),
        });
      }

      if (kunjunganRes?.data) {
        const availableVisits = kunjunganRes.data.filter((k) => !k.id_rawat_inap);
        setKunjunganList(availableVisits);
        if (availableVisits.length > 0) {
          setCheckinForm((prev) => ({
            ...prev,
            id_kunjungan: prev.id_kunjungan || availableVisits[0].id_kunjungan,
          }));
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

  if (!allowed) {
    return (
      <AccessDenied
        moduleName="Rawat Inap & Kasir"
        reason="Halaman ini hanya tersedia untuk Dokter, Bagian Kasir/Keuangan, dan Manajemen RS."
        allowedRolesLabel="Dokter, Kasir / Keuangan, Manajemen RS"
      />
    );
  }

  const handleCheckin = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await apiRequest('/rawat-inap/checkin', {
        method: 'POST',
        body: checkinForm,
      });
      setMessage({ type: 'success', text: res.message });
      setCheckinForm({ id_kunjungan: '', kode_kamar: '' });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleCheckout = async (id_rawat_inap) => {
    setMessage(null);
    try {
      const res = await apiRequest('/rawat-inap/checkout', {
        method: 'POST',
        body: { id_rawat_inap },
      });
      setMessage({ type: 'success', text: res.message });
      setInvoice(res.tagihan);
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleViewTagihan = async (id_rawat_inap) => {
    try {
      const res = await apiRequest(`/rawat-inap/${id_rawat_inap}/tagihan`);
      setInvoice(res.tagihan);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleUpdateMasterTarif = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await apiRequest(`/kamar/${tarifDemo.kode_kamar}/tarif`, {
        method: 'PUT',
        body: { tarif_harian: Number(tarifDemo.tarif_harian) },
      });
      setMessage({ type: 'success', text: res.message });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const availableRooms = kamarList.filter((k) => k.status_kamar === 'Tersedia');

  return (
    <div className="space-y-6">
      <div className="pt-1 pb-2 border-b-2 border-[#141414]">
        <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#1446A0] mb-1">
          <span className="w-2.5 h-2.5 bg-[#1446A0] border border-[#141414] inline-block" />
          Manajemen Kamar &amp; Pembayaran
        </div>
        <SplitWordHeading
          text="Rawat Inap & Kasir"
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {canCheckin && (
          <MotionCard delay={0.04} className="bauhaus-card p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b-2 border-[#141414]">
              <div className="w-8 h-8 bg-[#1446A0] text-white border border-[#141414] flex items-center justify-center">
                <LogIn className="w-4 h-4" />
              </div>
              <SplitWordHeading
                text="Penerimaan Kamar Rawat Inap"
                as="h2"
                className="text-lg font-black uppercase tracking-tight text-[#141414]"
              />
            </div>
            <p className="text-xs text-neutral-600">
              Pilih kunjungan pasien dan kamar yang tersedia. Tarif kamar saat masuk akan berlaku
              tetap hingga pasien pulang.
            </p>

            <form onSubmit={handleCheckin} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Kunjungan Pasien
                </label>
                <select
                  required
                  value={checkinForm.id_kunjungan}
                  onChange={(e) => setCheckinForm({ ...checkinForm, id_kunjungan: e.target.value })}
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
              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                  Kamar Rawat Tersedia
                </label>
                <select
                  required
                  value={checkinForm.kode_kamar}
                  onChange={(e) => setCheckinForm({ ...checkinForm, kode_kamar: e.target.value })}
                  className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                >
                  <option value="">-- Pilih Kamar Tersedia --</option>
                  {availableRooms.map((km) => (
                    <option key={km.kode_kamar} value={km.kode_kamar}>
                      {km.nama_kamar} ({km.kelas_kamar}) • {formatRupiah(km.tarif_harian)}/hari
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={availableRooms.length === 0 || kunjunganList.length === 0}
                className="w-full py-2.5 px-4 bg-[#1446A0] hover:bg-[#0F367D] disabled:bg-neutral-300 text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414] shadow-[3px_3px_0px_#141414]"
              >
                Daftarkan Rawat Inap (Check-In)
              </button>
            </form>
          </MotionCard>
        )}

        <MotionCard
          delay={0.08}
          className={`bauhaus-card p-6 space-y-4 ${!canCheckin ? 'lg:col-span-2' : ''}`}
        >
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#141414]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-[#F5B800] text-[#141414] border border-[#141414] flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
              <SplitWordHeading
                text={canEditMasterKamar ? 'Pengaturan Tarif & Status Kamar' : 'Informasi Kamar & Tarif'}
                as="h2"
                className="text-lg font-black uppercase tracking-tight text-[#141414]"
              />
            </div>
            {demoMode && (
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 bg-[#F5B800] border border-[#141414]">
                FR-08 Isolasi Tarif
              </span>
            )}
          </div>

          {canEditMasterKamar && (
            <form onSubmit={handleUpdateMasterTarif} className="space-y-3 text-sm pb-4 border-b-2 border-[#141414]">
              <p className="text-xs text-neutral-600">
                Penyesuaian tarif kamar baru hanya berlaku untuk pasien berikutnya dan tidak mengubah
                tagihan pasien yang sudah/sedang dirawat.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                    Pilih Kamar
                  </label>
                  <select
                    value={tarifDemo.kode_kamar}
                    onChange={(e) => {
                      const room = kamarList.find((k) => k.kode_kamar === e.target.value);
                      setTarifDemo({
                        kode_kamar: e.target.value,
                        tarif_harian: room ? String(room.tarif_harian) : '',
                      });
                    }}
                    className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-bold"
                  >
                    {kamarList.map((km) => (
                      <option key={km.kode_kamar} value={km.kode_kamar}>
                        {km.nama_kamar} ({km.kelas_kamar})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-[#141414] mb-1">
                    Tarif Baru (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    required
                    value={tarifDemo.tarif_harian}
                    onChange={(e) => setTarifDemo({ ...tarifDemo, tarif_harian: e.target.value })}
                    className="w-full px-3 py-2 bg-[#F4F1EA] border-2 border-[#141414] focus:bg-white focus:outline-none font-mono font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2 px-4 bg-[#141414] hover:bg-[#1446A0] text-white font-extrabold uppercase tracking-wider text-xs border-2 border-[#141414]"
                >
                  Simpan Tarif
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {kamarList.map((km) => (
              <div
                key={km.kode_kamar}
                className="text-xs p-3 bg-[#F4F1EA] border-2 border-[#141414] flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[#141414]">{km.nama_kamar}</span>
                  <span
                    className={`px-2 py-0.5 border border-[#141414] text-[10px] font-extrabold uppercase ${
                      km.status_kamar === 'Tersedia'
                        ? 'bg-[#F5B800] text-[#141414]'
                        : km.status_kamar === 'Terisi'
                        ? 'bg-[#E12D26] text-white'
                        : 'bg-neutral-300 text-[#141414]'
                    }`}
                  >
                    {km.status_kamar}
                  </span>
                </div>
                <div className="text-neutral-700">
                  {km.kelas_kamar} •{' '}
                  <span className="font-extrabold text-[#141414]">
                    {formatRupiah(km.tarif_harian)}/hr
                  </span>
                </div>
              </div>
            ))}
          </div>
        </MotionCard>
      </div>

      {/* Daftar Rawat Inap & Tagihan */}
      <MotionCard delay={0.12} className="bauhaus-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-[#1446A0]" />
            <SplitWordHeading
              text="Daftar Pasien Rawat Inap & Penagihan"
              as="h3"
              className="text-base font-black uppercase tracking-wider text-[#141414]"
            />
          </div>
          {demoMode && (
            <span className="text-xs text-neutral-600">
              Rumus: <code className="text-[#1446A0] font-bold">GREATEST(1, DATEDIFF) × tarif_saat_inap + total_obat</code>
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] font-extrabold uppercase tracking-wider text-[#141414] bg-[#F4F1EA] border-y-2 border-[#141414]">
              <tr>
                <th className="py-3 px-3">No. Rawat</th>
                <th className="py-3 px-3">Pasien</th>
                <th className="py-3 px-3">Kamar</th>
                <th className="py-3 px-3">Masuk / Pulang</th>
                <th className="py-3 px-3">Tarif Kamar Berlaku</th>
                <th className="py-3 px-3">Total Biaya</th>
                <th className="py-3 px-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-600">
                    Memuat daftar pasien rawat inap...
                  </td>
                </tr>
              ) : inapList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-600">
                    Belum ada data pasien rawat inap.
                  </td>
                </tr>
              ) : (
                inapList.map((ri) => {
                  const isActive = !ri.tanggal_keluar;
                  return (
                    <tr key={ri.id_rawat_inap} className="hover:bg-[#FFFDF5] align-top">
                      <td className="py-3 px-3">
                        <div className="font-mono font-extrabold text-[#1446A0]">
                          {ri.id_rawat_inap}
                        </div>
                        <div className="text-xs text-neutral-500">{ri.id_kunjungan}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#141414]">{ri.nama_pasien}</div>
                        <div className="text-xs font-mono text-neutral-600">{ri.no_rm}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#141414]">{ri.nama_kamar}</div>
                        <div className="text-xs text-neutral-600">{ri.kelas_kamar}</div>
                      </td>
                      <td className="py-3 px-3 text-xs space-y-1">
                        <div>
                          <span className="text-neutral-500">Masuk:</span>{' '}
                          {formatDateTime(ri.tanggal_masuk)}
                        </div>
                        <div>
                          <span className="text-neutral-500">Pulang:</span>{' '}
                          {ri.tanggal_keluar ? (
                            formatDateTime(ri.tanggal_keluar)
                          ) : (
                            <span className="px-2 py-0.5 bg-[#1446A0] text-white font-bold uppercase text-[10px]">
                              Dirawat
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs space-y-1">
                        <div className="font-extrabold text-[#1446A0]">
                          {formatRupiah(ri.tarif_saat_inap)} / hari
                        </div>
                        {demoMode && ri.selisih_tarif_master !== 0 && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#F5B800] border border-[#141414] text-[#141414] font-bold text-[10px]">
                            <ShieldCheck className="w-3 h-3" />
                            Master Kini: {formatRupiah(ri.tarif_master_sekarang)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs space-y-0.5">
                        <div className="font-black text-[#141414] text-sm">
                          {formatRupiah(ri.total_tagihan)}
                        </div>
                        <div className="text-neutral-600">
                          Kamar ({ri.lama_inap} hr): {formatRupiah(ri.biaya_kamar)}
                        </div>
                        <div className="text-neutral-600">Obat: {formatRupiah(ri.biaya_obat)}</div>
                      </td>
                      <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => handleViewTagihan(ri.id_rawat_inap)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F4F1EA] hover:bg-[#F5B800] border border-[#141414] text-[#141414] text-xs font-extrabold uppercase"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Kuitansi
                        </button>
                        {isActive && canCheckout && (
                          <button
                            onClick={() => handleCheckout(ri.id_rawat_inap)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#E12D26] hover:bg-[#141414] text-white border border-[#141414] text-xs font-extrabold uppercase"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Pulangkan
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </MotionCard>

      {/* Bauhaus Invoice Modal */}
      {invoice && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 border-2 border-[#141414] shadow-[8px_8px_0px_#141414] space-y-4">
            <div className="flex items-start justify-between border-b-2 border-[#141414] pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1446A0]">
                  Kuitansi Rawat Inap
                </div>
                <h3 className="text-lg font-black text-[#141414]">
                  {invoice.nama_pasien} ({invoice.no_rm})
                </h3>
              </div>
              <button
                onClick={() => setInvoice(null)}
                className="text-xs px-3 py-1 bg-[#E12D26] text-white border border-[#141414] font-extrabold uppercase"
              >
                Tutup
              </button>
            </div>

            <div className="text-xs space-y-2 bg-[#F4F1EA] p-4 border-2 border-[#141414]">
              <div className="flex justify-between">
                <span className="text-neutral-600">No. Perawatan:</span>
                <span className="font-mono font-bold">{invoice.id_rawat_inap}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">Kamar:</span>
                <span className="font-bold">
                  {invoice.nama_kamar} ({invoice.kelas_kamar})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">Masuk:</span>
                <span>{formatDateTime(invoice.tanggal_masuk)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">Pulang:</span>
                <span>
                  {invoice.tanggal_keluar ? formatDateTime(invoice.tanggal_keluar) : 'Masih Dirawat'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#141414]/20">
                <span className="font-bold">
                  Biaya Kamar ({invoice.lama_inap} hr × {formatRupiah(invoice.tarif_saat_inap)}):
                </span>
                <span className="font-black">{formatRupiah(invoice.biaya_kamar)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase text-[#141414]">
                Rincian Obat &amp; Farmasi:
              </div>
              {(invoice.rincian_obat || []).length === 0 ? (
                <p className="text-xs text-neutral-500 italic">Tidak ada tagihan resep obat.</p>
              ) : (
                <div className="divide-y divide-neutral-200 border-2 border-[#141414] text-xs">
                  {invoice.rincian_obat.map((ob, idx) => (
                    <div key={idx} className="flex justify-between px-3 py-2 bg-white">
                      <span>
                        {ob.nama_obat} ({ob.jumlah_obat} × {formatRupiah(ob.harga_saat_resep)})
                      </span>
                      <span className="font-bold">{formatRupiah(ob.subtotal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t-2 border-[#141414]">
              <span className="text-sm font-black uppercase text-[#141414]">Total Pembayaran</span>
              <span className="text-xl font-black text-[#1446A0]">
                {formatRupiah(invoice.total_tagihan)}
              </span>
            </div>

            <button
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#141414] hover:bg-[#1446A0] text-white text-xs font-extrabold uppercase tracking-wider border-2 border-[#141414]"
            >
              <Printer className="w-4 h-4" />
              Cetak Kuitansi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
