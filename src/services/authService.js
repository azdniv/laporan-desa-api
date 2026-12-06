const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';

async function loginUser({ email, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail || !password) {
    const err = new Error('Email dan kata sandi wajib diisi.');
    err.statusCode = 400;
    throw err;
  }

  const query = `
    SELECT id, name, email, password_hash, role, is_active
    FROM users
    WHERE LOWER(email) = $1
    LIMIT 1
  `;

  const { rows } = await pool.query(query, [normalizedEmail]);
  const user = rows[0];

  if (!user) {
    const err = new Error('Email atau kata sandi tidak cocok.');
    err.statusCode = 401;
    throw err;
  }

  if (!user.is_active) {
    const err = new Error('Akun ini sedang nonaktif. Hubungi administrator.');
    err.statusCode = 403;
    throw err;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    const err = new Error('Email atau kata sandi tidak cocok.');
    err.statusCode = 401;
    throw err;
  }

  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

module.exports = {
  loginUser,
};