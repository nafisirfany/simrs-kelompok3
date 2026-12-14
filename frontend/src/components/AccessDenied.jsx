import React from 'react';
import { ShieldAlert, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AccessDenied({ moduleName, reason, allowedRolesLabel }) {
  const { currentUser } = useAuth();

  return (
    <div className="bg-white border-2 border-[#141414] shadow-[6px_6px_0px_#141414] p-8 max-w-2xl mx-auto my-8 text-center">
      <div className="w-14 h-14 bg-[#E12D26] border-2 border-[#141414] flex items-center justify-center mx-auto mb-4 text-white shadow-[3px_3px_0px_#141414]">
        <ShieldAlert className="w-7 h-7" />
      </div>
      <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F5B800] border-2 border-[#141414] text-[#141414] text-xs font-extrabold uppercase tracking-wider mb-3">
        <Lock className="w-3.5 h-3.5" />
        403 FORBIDDEN — AKSES TERBATAS
      </div>
      <h2 className="text-xl font-extrabold text-[#141414] mb-2">
        Akses ke {moduleName} Ditolak
      </h2>
      <p className="text-sm text-neutral-700 mb-4">
        Akun aktif saat ini adalah <strong className="text-[#141414]">{currentUser.staffName}</strong> (
        {currentUser.label}).{' '}
        {reason || 'Peran ini tidak memiliki otorisasi untuk membuka modul ini.'}
      </p>
      {allowedRolesLabel && (
        <p className="text-xs text-neutral-700 bg-[#F4F1EA] border-2 border-[#141414] px-4 py-3">
          Peran yang diizinkan: <strong>{allowedRolesLabel}</strong>.
        </p>
      )}
    </div>
  );
}
