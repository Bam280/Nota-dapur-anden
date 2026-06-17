-- Dapur Anden schema (PostgreSQL). Designed for per-user data isolation and
-- efficient sales aggregation: receipt totals are denormalized onto the row so
-- dashboard queries never re-sum line items. Idempotent (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,             -- stored lowercased by the app
  password_hash TEXT NOT NULL,
  is_admin      BOOLEAN NOT NULL DEFAULT false,   -- platform admin (sees all warungs)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Upgrade path for databases created before is_admin existed.
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;

-- One settings row per user (the "warung" / restaurant profile).
CREATE TABLE IF NOT EXISTS settings (
  user_id     BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nama        TEXT NOT NULL DEFAULT 'Warung Saya',
  sejak       INTEGER,
  alamat      TEXT NOT NULL DEFAULT '',
  telp        TEXT NOT NULL DEFAULT '',
  email       TEXT NOT NULL DEFAULT '',
  pajak       NUMERIC(5,2) NOT NULL DEFAULT 0,    -- default tax rate (%)
  mata        TEXT NOT NULL DEFAULT 'Rp',         -- currency symbol
  logo_path   TEXT,                               -- filename under uploads/
  next_seq    BIGINT NOT NULL DEFAULT 1,          -- atomic per-user invoice counter
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Per-user reusable menu items (powers the "Dari Menu" picker).
CREATE TABLE IF NOT EXISTS menu_items (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  price      BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS receipts (
  id             BIGSERIAL PRIMARY KEY,
  user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_no     TEXT NOT NULL,
  seq            BIGINT NOT NULL,                 -- per-user running sequence
  customer       TEXT NOT NULL DEFAULT '',
  issued_at      TIMESTAMPTZ NOT NULL,            -- when the transaction happened
  payment_method TEXT NOT NULL DEFAULT 'Tunai',
  tax_rate       NUMERIC(5,2) NOT NULL DEFAULT 0,
  subtotal       BIGINT NOT NULL DEFAULT 0,       -- integer rupiah
  tax_amount     BIGINT NOT NULL DEFAULT 0,
  total          BIGINT NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, invoice_no)
);

CREATE TABLE IF NOT EXISTS receipt_items (
  id         BIGSERIAL PRIMARY KEY,
  receipt_id BIGINT NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  qty        INTEGER NOT NULL DEFAULT 1,
  price      BIGINT NOT NULL DEFAULT 0,           -- price per item
  position   INTEGER NOT NULL DEFAULT 0           -- preserves display order
);

CREATE TABLE IF NOT EXISTS password_resets (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Global, platform-wide configuration managed from the admin panel. Single row
-- (id = 1). Holds the PPN (Indonesian VAT) feature switch + default rate that
-- new warungs inherit.
CREATE TABLE IF NOT EXISTS app_config (
  id          INTEGER PRIMARY KEY DEFAULT 1,
  ppn_enabled BOOLEAN NOT NULL DEFAULT true,
  ppn_rate    NUMERIC(5,2) NOT NULL DEFAULT 11,   -- Indonesia PPN is 11%
  ppn_label   TEXT NOT NULL DEFAULT 'PPN',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT app_config_singleton CHECK (id = 1)
);
INSERT INTO app_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Indexes tuned for the dashboard (range scans over issued_at per user) and
-- history listing (newest-first per user).
CREATE INDEX IF NOT EXISTS idx_receipts_user_issued ON receipts(user_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt ON receipt_items(receipt_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_user ON menu_items(user_id);
CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token_hash);
-- Platform-wide newest-first scan for the admin "all receipts" view.
CREATE INDEX IF NOT EXISTS idx_receipts_issued ON receipts(issued_at DESC);
