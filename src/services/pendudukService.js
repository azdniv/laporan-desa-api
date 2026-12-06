const pool = require('../config/db');

const BASE_SELECT = `
  SELECT id, nik, nama_lengkap, jenis_kelamin, tanggal_lahir,
         alamat, rt, rw, no_hp, created_by, updated_by,
         created_at, updated_at
    FROM penduduk
`;

const getAll = async ({ search, rt, rw } = {}) => {
  const conditions = [];
  const params = [];

  if (search && String(search).trim()) {
    params.push(`%${String(search).trim()}%`);
    const idx = params.length;
    conditions.push(`(nik ILIKE $${idx} OR nama_lengkap ILIKE $${idx} OR alamat ILIKE $${idx})`);
  }

  if (rt && String(rt).trim()) {
    params.push(String(rt).trim());
    conditions.push(`rt = $${params.length}`);
  }

  if (rw && String(rw).trim()) {
    params.push(String(rw).trim());
    conditions.push(`rw = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `${BASE_SELECT} ${whereClause} ORDER BY nama_lengkap ASC, id ASC`,
    params
  );

  return result.rows;
};

const getById = async (id) => {
  const result = await pool.query(`${BASE_SELECT} WHERE id = $1 LIMIT 1`, [id]);
  return result.rows[0] || null;
};

const create = async (payload) => {
  try {
    const result = await pool.query(
      `INSERT INTO penduduk (
         nik, nama_lengkap, jenis_kelamin, tanggal_lahir,
         alamat, rt, rw, no_hp, created_by, updated_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       RETURNING id, nik, nama_lengkap, jenis_kelamin, tanggal_lahir,
                 alamat, rt, rw, no_hp, created_by, updated_by,
                 created_at, updated_at`,
      [
        payload.nik,
        payload.nama_lengkap,
        payload.jenis_kelamin || null,
        payload.tanggal_lahir || null,
        payload.alamat,
        payload.rt || null,
        payload.rw || null,
        payload.no_hp || null,
        payload.actor_id || null,
      ]
    );

    return { data: result.rows[0] };
  } catch (err) {
    if (err.code === '23505') {
      return { error: 'DUPLICATE_NIK' };
    }
    if (err.code === '23514' || err.code === '22P02') {
      return { error: 'INVALID_FORMAT' };
    }
    throw err;
  }
};

const update = async (id, payload) => {
  try {
    const result = await pool.query(
      `UPDATE penduduk
          SET nik = $1,
              nama_lengkap = $2,
              jenis_kelamin = $3,
              tanggal_lahir = $4,
              alamat = $5,
              rt = $6,
              rw = $7,
              no_hp = $8,
              updated_by = $9,
              updated_at = NOW()
        WHERE id = $10
        RETURNING id, nik, nama_lengkap, jenis_kelamin, tanggal_lahir,
                  alamat, rt, rw, no_hp, created_by, updated_by,
                  created_at, updated_at`,
      [
        payload.nik,
        payload.nama_lengkap,
        payload.jenis_kelamin || null,
        payload.tanggal_lahir || null,
        payload.alamat,
        payload.rt || null,
        payload.rw || null,
        payload.no_hp || null,
        payload.actor_id || null,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return { error: 'NOT_FOUND' };
    }

    return { data: result.rows[0] };
  } catch (err) {
    if (err.code === '23505') {
      return { error: 'DUPLICATE_NIK' };
    }
    if (err.code === '23514' || err.code === '22P02') {
      return { error: 'INVALID_FORMAT' };
    }
    throw err;
  }
};

const remove = async (id) => {
  try {
    const result = await pool.query(
      'DELETE FROM penduduk WHERE id = $1 RETURNING id, nik, nama_lengkap',
      [id]
    );

    if (result.rows.length === 0) {
      return { error: 'NOT_FOUND' };
    }

    return { data: result.rows[0] };
  } catch (err) {
    if (err.code === '23503') {
      return { error: 'HAS_REPORTS' };
    }
    throw err;
  }
};

module.exports = { getAll, getById, create, update, remove };