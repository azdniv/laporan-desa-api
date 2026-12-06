CREATE SEQUENCE IF NOT EXISTS report_ticket_seq START 1;

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  ticket_code VARCHAR(30) UNIQUE NOT NULL,
  penduduk_id INT NOT NULL REFERENCES penduduk(id) ON DELETE RESTRICT,
  category VARCHAR(100) NOT NULL,
  location VARCHAR(200) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Laporan Diterima'
    CHECK (status IN (
      'Laporan Diterima',
      'Sedang Diverifikasi',
      'Dalam Tindak Lanjut',
      'Selesai',
      'Ditolak'
    )),
  note TEXT NOT NULL DEFAULT 'Laporan aspirasi Anda telah diterima dan menunggu verifikasi perangkat desa.',
  handled_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reports_penduduk_id ON reports(penduduk_id);