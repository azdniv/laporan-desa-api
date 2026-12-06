CREATE TABLE IF NOT EXISTS penduduk (
  id SERIAL PRIMARY KEY,
  nik CHAR(16) UNIQUE NOT NULL
    CHECK (nik ~ '^[0-9]{16}$'),
  nama_lengkap VARCHAR(150) NOT NULL,
  jenis_kelamin VARCHAR(10)
    CHECK (jenis_kelamin IN ('L', 'P')),
  tanggal_lahir DATE,
  alamat TEXT NOT NULL,
  rt VARCHAR(5),
  rw VARCHAR(5),
  no_hp VARCHAR(20),
  created_by INT REFERENCES users(id) ON DELETE SET NULL,
  updated_by INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
