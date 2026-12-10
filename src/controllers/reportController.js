const cloudinary = require('cloudinary').v2;
const reportService = require('../services/reportService');
const { sendTicketEmail } = require('../services/emailService');

const VALID_STATUS = [
  'Laporan Diterima',
  'Sedang Diverifikasi',
  'Dalam Tindak Lanjut',
  'Selesai',
  'Ditolak',
];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const sendError = (res, code, message) =>
  res.status(code).json({ success: false, message });

const isValidId = (id) => /^\d+$/.test(String(id));
const isValidNik = (nik) => /^[0-9]{16}$/.test(String(nik || '').trim());

function uploadBufferToCloudinary(buffer, folder = 'sapadesa/reports') {
  return new Promise((resolve, reject) => {
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return reject(
        new Error('Konfigurasi Cloudinary (CLOUD_NAME, API_KEY, API_SECRET) belum lengkap.')
      );
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result?.secure_url || result?.url || null);
      }
    );

    uploadStream.end(buffer);
  });
}

const getReports = async (req, res) => {
  try {
    const { search, ticket_code } = req.query;
    const keyword = search || ticket_code;

    const data = await reportService.getAll(keyword);

    res.status(200).json({
      success: true,
      message: 'Data laporan berhasil diambil',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const getReportById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return sendError(res, 400, 'ID laporan tidak valid');
    }

    const data = await reportService.getById(id);

    if (!data) {
      return sendError(res, 404, 'Laporan dengan ID tersebut tidak ditemukan');
    }

    res.status(200).json({
      success: true,
      message: 'Detail laporan berhasil ditemukan',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const getReportByCode = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!code) {
      return sendError(res, 400, 'Kode tiket wajib diisi');
    }

    const data = await reportService.getByCode(code);
    if (!data) {
      return sendError(res, 404, 'Nomor tiket tidak ditemukan');
    }

    res.status(200).json({
      success: true,
      message: 'Status laporan berhasil ditemukan',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const createReport = async (req, res) => {
  try {
    const body = req.body || {};
    const {
      nik,
      nama_lengkap,
      reporter_name,
      category,
      location,
      title,
      description,
      whatsapp,
    } = body;

    const cleanNik = String(nik || '').replace(/\D/g, '').trim();
    const fullName = String(nama_lengkap || reporter_name || '').trim();

    if (
      !isValidNik(cleanNik) ||
      !fullName ||
      !category?.trim() ||
      !location?.trim() ||
      !title?.trim() ||
      !description?.trim()
    ) {
      return sendError(
        res,
        400,
        'NIK (16 digit), nama lengkap, kategori, lokasi, judul, dan deskripsi wajib diisi'
      );
    }

    let photoUrl = null;
    if (req.file?.buffer) {
      photoUrl = await uploadBufferToCloudinary(req.file.buffer);
    }

    const result = await reportService.create({
      nik: cleanNik,
      nama_lengkap: fullName,
      category: category.trim(),
      location: location.trim(),
      title: title.trim(),
      description: description.trim(),
      whatsapp: whatsapp ? String(whatsapp).trim() : null,
      photos: photoUrl,
    });

    if (result?.error === 'PENDUDUK_NOT_FOUND') {
      return sendError(
        res,
        404,
        'Data NIK dan Nama Lengkap tidak cocok atau belum terdaftar di database penduduk desa.'
      );
    }

    const created = result?.data || {};
    const recipientEmail = String(created.email || '').trim();

    if (recipientEmail) {
      try {
        await sendTicketEmail({
          to: recipientEmail,
          ticketCode: created.ticket_code,
          title: created.title || title.trim(),
          reporterName:
            created.reporter_name || created.nama_lengkap || fullName,
        });
      } catch (emailErr) {
        console.error('Gagal mengirim email notifikasi tiket:', emailErr.message);
      }
    }

    res.status(201).json({
      success: true,
      message: `Laporan berhasil dikirim. Simpan nomor tiket Anda: ${created.ticket_code}`,
      data: created,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, err.message || 'Terjadi kesalahan pada server');
  }
};

const updateReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { response_text, new_status } = req.body || {};
    const adminId = req.user?.sub || req.body?.admin_id;

    if (!isValidId(id)) return sendError(res, 400, 'ID laporan tidak valid');
    if (!isValidId(adminId) || !response_text?.trim()) {
      return sendError(res, 400, 'admin_id dan response_text wajib diisi');
    }
    if (new_status && !VALID_STATUS.includes(new_status)) {
      return sendError(
        res,
        400,
        `new_status harus salah satu dari: ${VALID_STATUS.join(', ')}`
      );
    }

    const payload = {
      ...(req.body || {}),
      admin_id: adminId,
      response_text: response_text.trim(),
    };

    const result = await reportService.respond(id, payload);
    if (result.error === 'REPORT_NOT_FOUND') {
      return sendError(res, 404, 'Laporan tidak ditemukan');
    }
    if (result.error === 'NOT_ADMIN') {
      return sendError(
        res,
        403,
        'Hanya perangkat desa/admin yang dapat menanggapi laporan'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Tanggapan berhasil disimpan',
      data: result.data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

const deleteReport = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return sendError(res, 400, 'ID tidak valid');

    const data = await reportService.remove(id);
    if (!data) return sendError(res, 404, 'Laporan tidak ditemukan');

    res.status(200).json({
      success: true,
      message: 'Laporan berhasil dihapus',
      data,
    });
  } catch (err) {
    console.error(err);
    sendError(res, 500, 'Terjadi kesalahan pada server');
  }
};

module.exports = {
  getReports,
  getReportById,
  getReportByCode,
  createReport,
  updateReport,
  updateReportStatus: updateReport,
  deleteReport,
};