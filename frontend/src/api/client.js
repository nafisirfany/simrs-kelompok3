const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

let activeRole = 'admin_rs';

export function setApiRole(role) {
  activeRole = role;
}

export function getApiRole() {
  return activeRole;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {} } = options;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': activeRole,
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data.message || `HTTP Error ${res.status}`);
    error.status = res.status;
    error.code = data.error;
    error.payload = data;
    throw error;
  }

  return data;
}

export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatDateTime(value) {
  if (!value) return '-';
  const normalized = String(value).replace(' ', 'T');
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
