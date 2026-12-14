import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Parses a MySQL script containing DELIMITER // blocks so it can be executed
 * statement-by-statement over mysql2 without requiring the mysql CLI binary.
 */
export function parseSqlStatements(rawSql) {
  const lines = rawSql.replace(/\r\n/g, '\n').split('\n');
  let delimiter = ';';
  let buffer = '';
  const statements = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) {
      continue;
    }

    const delimMatch = trimmed.match(/^DELIMITER\s+(.+)$/i);
    if (delimMatch) {
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = '';
      }
      delimiter = delimMatch[1].trim();
      continue;
    }

    buffer += (buffer ? '\n' : '') + line;

    if (buffer.trimEnd().endsWith(delimiter)) {
      const idx = buffer.lastIndexOf(delimiter);
      const stmt = buffer.slice(0, idx).trim();
      if (stmt) {
        statements.push(stmt);
      }
      buffer = '';
    }
  }

  if (buffer.trim()) {
    statements.push(buffer.trim());
  }

  return statements;
}

async function main() {
  const officialSqlPath = path.resolve(__dirname, '../../../SBD3F_Kelompok3_Teori_RumahSakit.sql');
  const legacySqlPath = path.resolve(__dirname, '../../../database.sql');
  let sqlFilePath = officialSqlPath;
  try {
    await fs.access(officialSqlPath);
  } catch {
    sqlFilePath = legacySqlPath;
  }
  const rawSql = await fs.readFile(sqlFilePath, 'utf8');
  const statements = parseSqlStatements(rawSql);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: false,
  });

  try {
    console.log(`Menjalankan ${statements.length} pernyataan SQL dari database.sql...`);
    for (const stmt of statements) {
      await connection.query(stmt);
    }
    console.log('Database db_rs_kelompok3 berhasil dibuat dan diisi data awal (seeding selesai).');
  } finally {
    await connection.end();
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase()
) {
  main().catch((err) => {
    console.error('Gagal melakukan setup database:', err.message);
    process.exit(1);
  });
}
