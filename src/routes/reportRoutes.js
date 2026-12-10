const { Router } = require('express');
const { uploadReportPhoto } = require('../middlewares/uploadMiddleware');
const {
  createReport,
  getReportByCode,
  getReports,
  getReportById,
  updateReportStatus,
  deleteReport,
} = require('../controllers/reportController');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');

const router = Router();

// ==========================================
// RUTE PUBLIK (Warga - Tanpa Login)
// ==========================================
router.post('/', uploadReportPhoto.single('photos'), createReport);
router.get('/track/:code', getReportByCode);

// ==========================================
// RUTE TERLINDUNGI (Perangkat Desa - Wajib Token JWT)
// ==========================================
router.get(
  '/',
  verifyToken,
  requireRole('admin', 'kades', 'operator'),
  getReports
);

router.get(
  '/:id',
  verifyToken,
  requireRole('admin', 'kades', 'operator'),
  getReportById
);

router.patch(
  '/:id/status',
  verifyToken,
  requireRole('admin', 'operator'),
  updateReportStatus
);

router.delete(
  '/:id',
  verifyToken,
  requireRole('admin'),
  deleteReport
);

module.exports = router;