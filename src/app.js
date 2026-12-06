require('dotenv').config();
const express = require('express');
const cors = require('cors');
const reportRoutes = require('./routes/reportRoutes');
const pendudukRoutes = require('./routes/pendudukRoutes');
const authRoutes = require('./routes/authRoutes');
const app = express();
const path = require('path');

const allowedOrigins = [
  'http://localhost:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin tidak diizinkan oleh CORS'));
    },
  })
);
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
app.listen(PORT, () => console.log(`Server berjalan di http://localhost:${PORT}`));