const pendudukService = require('../services/pendudukService');

const sendError = (res, code, message) =>
  res.status(code).json({ success: false, message });

const isValidId = (id) => /^\d+$/.test(String(id));
const isValidNik = (nik) => /^[0-9]{16}$/.test(String(nik || '').trim());

const normalizePayload = (body) => ({
  nik: String(body.nik || '').trim(),
  nama_lengkap: String(body.nama_lengkap || '').trim(),
  jenis_kelamin: body.jenis_kelamin ? String(body.jenis_kelamin).trim().toUpperCase() : null,
  tanggal_lahir: body.tanggal_lahir ? String(body.tanggal_lahir).trim() : null,
  alamat: String(body.alamat || '').trim(),
  rt: body.rt ? String(body.rt).trim() : null,
  rw: body.rw ? String(body.rw).trim() : null,
  no_hp: body.no_hp ? String(body.no_hp).trim() : null,
  actor_id: isValidId(body.actor_id) ? Number(body.actor_id) : null,
});

const getPenduduk = async (req, res) => {
  try {
    const { search, rt, rw } = req.query;
    const data = await pendudukService.getAll({ search, rt, rw });

    res.status(200).json({
      success: true,
      message: 'Data penduduk berhasil diambil',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const getPendudukById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return sendError(res, 400, 'ID penduduk tidak valid');
    }

    const data = await pendudukService.getById(id);
    if (!data) {
      return sendError(res, 404, 'Data penduduk tidak ditemukan');
    }

    res.status(200).json({
      success: true,
      message: 'Detail penduduk berhasil ditemukan',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const createPenduduk = async (req, res) => {
  try {
    const payload = normalizePayload(req.body);

    if (!isValidNik(payload.nik)) {
      return sendError(res, 400, 'NIK harus terdiri dari 16 digit angka');
    }
    if (!payload.nama_lengkap || !payload.alamat) {
      return sendError(res, 400, 'nik, nama_lengkap, dan alamat wajib diisi');
    }

    const result = await pendudukService.create(payload);

    if (result.error === 'DUPLICATE_NIK') {
      return sendError(res, 409, 'NIK sudah terdaftar di database penduduk');
    }
    if (result.error === 'INVALID_FORMAT') {
      return sendError(res, 400, 'Format data tidak valid (cek jenis kelamin atau tanggal lahir)');
    }

    res.status(201).json({
      success: true,
      message: 'Data penduduk berhasil ditambahkan',
      data: result.data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const updatePenduduk = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return sendError(res, 400, 'ID penduduk tidak valid');
    }

    const payload = normalizePayload(req.body);

    if (!isValidNik(payload.nik)) {
      return sendError(res, 400, 'NIK harus terdiri dari 16 digit angka');
    }
    if (!payload.nama_lengkap || !payload.alamat) {
      return sendError(res, 400, 'nik, nama_lengkap, dan alamat wajib diisi');
    }

    const result = await pendudukService.update(id, payload);

    if (result.error === 'NOT_FOUND') {
      return sendError(res, 404, 'Data penduduk tidak ditemukan');
    }
    if (result.error === 'DUPLICATE_NIK') {
      return sendError(res, 409, 'NIK sudah digunakan oleh data penduduk lain');
    }
    if (result.error === 'INVALID_FORMAT') {
      return sendError(res, 400, 'Format data tidak valid (cek jenis kelamin atau tanggal lahir)');
    }

    res.status(200).json({
      success: true,
      message: 'Data penduduk berhasil diperbarui',
      data: result.data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const deletePenduduk = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return sendError(res, 400, 'ID penduduk tidak valid');
    }

    const result = await pendudukService.remove(id);

    if (result.error === 'NOT_FOUND') {
      return sendError(res, 404, 'Data penduduk tidak ditemukan');
    }
    if (result.error === 'HAS_REPORTS') {
      return sendError(
        res,
        409,
        'Data penduduk tidak dapat dihapus karena masih terhubung dengan laporan warga'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Data penduduk berhasil dihapus',
      data: result.data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

module.exports = {
  getPenduduk,
  getPendudukById,
  createPenduduk,
  updatePenduduk,
  deletePenduduk,
};