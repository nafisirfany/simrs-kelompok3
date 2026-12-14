import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/api.js';

export function createApp() {
  const app = express();

  const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json());

  app.use('/api', apiRoutes);

  app.use((req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    });
  });

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    const status = err.statusCode || 500;
    res.status(status).json({
      error: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'Terjadi kesalahan pada server.',
    });
  });

  return app;
}

export default createApp;
