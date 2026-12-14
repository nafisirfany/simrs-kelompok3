import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ROLE_CATALOG } from '../context/AuthContext.jsx';

export default function RoleBadge({ roleId }) {
  const info = ROLE_CATALOG[roleId] || ROLE_CATALOG.admin_rs;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${info.badgeClass}`}
    >
      <ShieldCheck className="w-3.5 h-3.5" />
      {info.label}
    </span>
  );
}
