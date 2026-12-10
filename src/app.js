require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const reportRoutes = require('./routes/reportRoutes');
const pendudukRoutes = require('./routes/pendudukRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

const normalizeOrigin = (url = '') => url.trim().replace(/\/+$/, '');

const allowedOrigins = [
  'http://localhost:5173',
  process.env.FRONTEND_URL,
]
  .map(normalizeOrigin)
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    const cleanOrigin = normalizeOrigin(origin || '');
    const isVercelDomain = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(cleanOrigin);

    if (!cleanOrigin || allowedOrigins.includes(cleanOrigin) || isVercelDomain) {
      return callback(null, true);
    }

    return callback(new Error('Origin tidak diizinkan oleh CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ success: true, message: 'API Portal Lapor Desa berjalan' });
});

app.use('/reports', reportRoutes);
app.use('/penduduk', pendudukRoutes);
app.use('/auth', authRoutes);
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' });
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Terjadi kesalahan pada server',
  });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));
}

module.exports = app;