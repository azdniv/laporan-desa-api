const multer = require('multer');

const fileFilter = (_req, file, cb) => {
  const allowedMime = ['image/jpeg', 'image/png'];
  if (!allowedMime.includes(file.mimetype)) {
    const err = new Error('Format foto harus JPG atau PNG.');
    err.status = 400;
    return cb(err, false);
  }
  cb(null, true);
};

const uploadReportPhoto = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },  
});

module.exports = {
  uploadReportPhoto,
};