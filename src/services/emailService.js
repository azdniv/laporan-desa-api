const nodemailer = require('nodemailer');

function createTransporter() {
  const host = process.env.MAIL_HOST || 'smtp.gmail.com';
  const port = Number(process.env.MAIL_PORT || 587);
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASS;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendTicketEmail({ to, ticketCode, title, reporterName }) {
  if (!to || !ticketCode) {
    return { skipped: true, reason: 'Email tujuan atau kode tiket kosong' };
  }

  const transporter = createTransporter();
  if (!transporter) {
    throw new Error('MAIL_USER atau MAIL_PASS belum diatur di .env');
  }

  const from = process.env.MAIL_FROM || `"SapaDesa" <${process.env.MAIL_USER}>`;

  const info = await transporter.sendMail({
    from,
    to,
    subject: `[SapaDesa] Kode Tiket Laporan Anda: ${ticketCode}`,
    text: [
      `Halo ${reporterName || 'Warga'},`,
      '',
      'Laporan Anda telah berhasil tercatat di SapaDesa.',
      `Kode Tiket : ${ticketCode}`,
      `Judul       : ${title || '-'}`,
      'Status      : Laporan Diterima',
      '',
      'Simpan kode tiket ini untuk memantau status tindak lanjut laporan Anda.',
    ].join('\n'),
  });

  return { skipped: false, messageId: info.messageId };
}

module.exports = { sendTicketEmail };