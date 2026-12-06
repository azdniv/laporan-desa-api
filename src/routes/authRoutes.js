const { Router } = require('express');
const { handleLogin } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');

const router = Router();

router.post('/login', handleLogin);
router.get('/me', verifyToken, (req, res) => {
  return res.status(200).json({
    success: true,
    data: req.user,
  });
});

module.exports = router;