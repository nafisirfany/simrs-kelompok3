/**
 * Generates sequential string IDs matching the seeded SQL convention (e.g. RM004, KJ005, RI002, RS004).
 */
export async function generateNextId(executor, table, column, prefix, padLength = 3) {
  const sql = `SELECT ${column} AS id FROM ${table} WHERE ${column} LIKE ? ORDER BY ${column} DESC LIMIT 1`;
  const [rows] = await executor.query(sql, [`${prefix}%`]);
  if (!rows || rows.length === 0) {
    return `${prefix}${String(1).padStart(padLength, '0')}`;
  }
  const latest = String(rows[0].id || '');
  const numericPart = parseInt(latest.slice(prefix.length), 10);
  const nextNumber = Number.isFinite(numericPart) ? numericPart + 1 : 1;
  return `${prefix}${String(nextNumber).padStart(padLength, '0')}`;
}
