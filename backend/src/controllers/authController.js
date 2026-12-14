import { ROLES, extractRoleFromRequest } from '../middleware/rbac.js';

export function listRoles(_req, res) {
  res.json({
    roles: Object.values(ROLES),
  });
}

export function switchRole(req, res) {
  const { role } = req.body || {};
  if (!role || !ROLES[role]) {
    return res.status(400).json({
      error: 'INVALID_ROLE',
      message: `Peran tidak valid. Pilih salah satu: ${Object.keys(ROLES).join(', ')}`,
    });
  }

  const profile = ROLES[role];
  const token = Buffer.from(
    JSON.stringify({ role: profile.id, issuedAt: new Date().toISOString() }),
    'utf8'
  ).toString('base64url');

  return res.json({
    message: `Berhasil beralih peran ke ${profile.label}`,
    token,
    user: profile,
  });
}

export function getCurrentSession(req, res) {
  const roleKey = extractRoleFromRequest(req);
  if (!roleKey || !ROLES[roleKey]) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Belum ada peran aktif.',
    });
  }
  return res.json({ user: ROLES[roleKey] });
}
