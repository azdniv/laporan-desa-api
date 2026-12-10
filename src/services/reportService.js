const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const ALLOWED_RESPONDER_ROLES = ['admin', 'kades', 'operator'];

function maskName(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Warga Desa';
  if (parts.length === 1) {
    return parts[0].length <= 2 ? `${parts[0][0]}*` : `${parts[0].slice(0, 2)}***`;
  }
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function generateTicketCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SD-${y}${m}${d}-${rand}`;
}

function removeUploadedFile(photoUrl) {
  if (!photoUrl || typeof photoUrl !== 'string') return;
  if (!photoUrl.startsWith('/uploads/')) return;

  const relativePath = photoUrl.replace(/^\/+/, '');
  const fullPath = path.resolve(process.cwd(), relativePath);
  const uploadsRoot = path.resolve(process.cwd(), 'uploads');

  if (!fullPath.startsWith(uploadsRoot + path.sep)) return;

  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Gagal menghapus file lampiran:', err.message);
    }
  });
}

const BASE_SELECT = `
  SELECT r.id, r.ticket_code, r.category, r.title, r.description,
         r.location, r.photos, r.status, r.created_at, r.updated_at,
         p.nama_lengkap AS reporter_name, p.rt, p.rw,
         resp.response_text
    FROM reports r
    JOIN penduduk p ON p.id = r.penduduk_id
    LEFT JOIN LATERAL (
      SELECT response_text
        FROM responses
       WHERE report_id = r.id
       ORDER BY created_at DESC, id DESC
       LIMIT 1
    ) resp ON TRUE
`;

const getAll = async (keyword) => {
  const params = [];
  let where = '';

  if (keyword && String(keyword).trim()) {
    params.push(`%${String(keyword).trim()}%`);
    where = `WHERE r.ticket_code ILIKE $1 OR r.category ILIKE $1 OR r.title ILIKE $1 OR p.nama_lengkap ILIKE $1`;
  }

  const result = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY r.created_at DESC`,
    params
  );
  return result.rows;
};

const getById = async (id) => {
  const result = await pool.query(
    `${BASE_SELECT} WHERE r.id = $1`,
    [id]
  );
  return result.rows[0] || null;
};

const getByCode = async (code) => {
  const normalizedCode = String(code).trim().toUpperCase();
  const result = await pool.query(
    `${BASE_SELECT} WHERE UPPER(r.ticket_code) = $1 LIMIT 1`,
    [normalizedCode]
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    ...row,
    reporter_name: maskName(row.reporter_name),
  };
};

// Validasi NIK + Nama Lengkap terhadap tabel penduduk sebelum insert laporan
const create = async ({
  nik,
  nama_lengkap,
  category,
  title,
  description,
  location,
  whatsapp = null,
  photos = null,
}) => {
  const pendudukRes = await pool.query(
    `SELECT id, nama_lengkap, email, rt, rw
       FROM penduduk
      WHERE nik = $1 AND LOWER(TRIM(nama_lengkap)) = LOWER(TRIM($2))
      LIMIT 1`,
    [nik, nama_lengkap]
  );

  if (pendudukRes.rows.length === 0) {
    removeUploadedFile(photos);
    return { error: 'PENDUDUK_NOT_FOUND' };
  }

  const penduduk = pendudukRes.rows[0];
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  const ticketCode = `LD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomPart}`;

  try {
    const result = await pool.query(
      `INSERT INTO reports (penduduk_id, ticket_code, category, title, description, location, photos, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Laporan Diterima')
       RETURNING *`,
      [penduduk.id, ticketCode, category, title, description, location, photos]
    );

    return {
      data: {
        ...result.rows[0],
        email: penduduk.email || null,
        whatsapp: whatsapp || null,
        reporter_name: maskName(penduduk.nama_lengkap),
        rt: penduduk.rt,
        rw: penduduk.rw,
        response_text: null,
      },
    };
  } catch (err) {
    removeUploadedFile(photos);
    throw err;
  }
};

const respond = async (reportId, { admin_id, response_text, new_status }) => {
  const cleanResponseText = String(response_text || '').trim();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const reportRes = await client.query(
      'SELECT id, status FROM reports WHERE id = $1 FOR UPDATE',
      [reportId]
    );
    if (reportRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'REPORT_NOT_FOUND' };
    }

    const adminRes = await client.query(
      'SELECT id, role FROM users WHERE id = $1',
      [admin_id]
    );
    const responder = adminRes.rows[0];
    if (!responder || !ALLOWED_RESPONDER_ROLES.includes(String(responder.role || '').toLowerCase())) {
      await client.query('ROLLBACK');
      return { error: 'NOT_ADMIN' };
    }

    const inserted = await client.query(
      `INSERT INTO responses (report_id, admin_id, response_text)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [reportId, admin_id, cleanResponseText]
    );

    const targetStatus = new_status || reportRes.rows[0].status;
    const updatedReportRes = await client.query(
      'UPDATE reports SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [targetStatus, reportId]
    );

    await client.query('COMMIT');

    return {
      data: {
        ...updatedReportRes.rows[0],
        response_text: inserted.rows[0].response_text,
        response: inserted.rows[0],
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const remove = async (id) => {
  const result = await pool.query(
    'DELETE FROM reports WHERE id = $1 RETURNING *',
    [id]
  );
  const deletedRow = result.rows[0];

  if (deletedRow?.photos) {
    removeUploadedFile(deletedRow.photos);
  }

  return deletedRow;
};

module.exports = { getAll, getById, getByCode, create, respond, remove };