const { Router } = require('express');
const { verifyToken, requireRole } = require('../middlewares/authMiddleware');
const pendudukController = require('../controllers/pendudukController');

const router = Router();

router.use(verifyToken);

// Sesuaikan nama method dengan yang ada di pendudukController.js
router.get(
  '/',
  requireRole('admin', 'kades', 'operator'),
  pendudukController.getPenduduk || pendudukController.getAllPenduduk
);
router.post(
  '/',
  requireRole('admin', 'operator'),
  pendudukController.createPenduduk
);
router.put(
  '/:id',
  requireRole('admin', 'operator'),
  pendudukController.updatePenduduk
);
router.delete(
  '/:id',
  requireRole('admin'),
  pendudukController.deletePenduduk
);

module.exports = router;