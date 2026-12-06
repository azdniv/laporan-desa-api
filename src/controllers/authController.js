const { loginUser } = require('../services/authService');

async function handleLogin(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const result = await loginUser({ email, password });

    return res.status(200).json({
      success: true,
      message: 'Login berhasil.',
      data: result,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }
    return next(err);
  }
}

module.exports = {
  handleLogin,
};