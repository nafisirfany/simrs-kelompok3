import dotenv from 'dotenv';
import createApp from './app.js';
import db from './config/db.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);
const app = createApp();

async function start() {
  try {
    await db.testDatabaseConnection();
    console.log(
      `Terhubung ke MySQL (${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'db_rs_kelompok3'})`
    );
  } catch (err) {
    console.warn(
      `[Peringatan] Koneksi awal ke MySQL belum berhasil (${err.message}). Pastikan MySQL berjalan dan database sudah di-seed.`
    );
  }

  app.listen(PORT, () => {
    console.log(`SIMRS Kelompok 3 Backend berjalan di http://localhost:${PORT}`);
  });
}

start();
