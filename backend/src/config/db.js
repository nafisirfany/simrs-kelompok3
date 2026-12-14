import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export function buildMysqlConnectionOptions(includeDatabase = true) {
  const host = process.env.DB_HOST || '127.0.0.1';
  const useSsl = process.env.DB_SSL === 'true';
  const allowPublicKey =
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== undefined
      ? process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
      : true;

  const opts = {
    host,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    decimalNumbers: true,
    dateStrings: true,
    allowPublicKeyRetrieval: allowPublicKey,
  };

  if (includeDatabase) {
    opts.database = process.env.DB_NAME || 'db_rs_kelompok3';
  }
  if (useSsl) {
    opts.ssl = { rejectUnauthorized: false };
  }
  return opts;
}

const dbConfig = {
  ...buildMysqlConnectionOptions(true),
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
};

let pool = mysql.createPool(dbConfig);

/**
 * Allows replacing the pool instance during automated tests.
 */
export function setPool(customPool) {
  pool = customPool;
}

export function getPool() {
  return pool;
}

export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function getConnection() {
  return pool.getConnection();
}

export async function testDatabaseConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.query('SELECT 1 AS ok');
    return true;
  } finally {
    connection.release();
  }
}

export default {
  getPool,
  setPool,
  query,
  getConnection,
  testDatabaseConnection,
};
