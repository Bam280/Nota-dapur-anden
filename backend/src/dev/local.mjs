// Turnkey local run with ZERO external services — boots a PostgreSQL server in
// user space (no Docker, no sudo, no system install), migrates, seeds on first
// run, then starts the API + PWA. Intended for local/offline use.
//
//   npm run local      → open http://localhost:4000
//
// Data persists in backend/.localpg, so your receipts survive restarts.
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

const dataDir = process.env.LOCAL_PG_DIR || path.join(backendRoot, '.localpg');
const port = Number(process.env.LOCAL_PG_PORT) || 5433;
const creds = { user: 'dapur', password: 'dapur', database: 'dapur_anden' };

const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: creds.user, password: creds.password, port, persistent: true });

// initialise() only on a fresh data dir (it downloads the PG binary on first use).
if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
  console.log('• Menyiapkan database lokal (sekali saja, mengunduh PostgreSQL)…');
  await pg.initialise();
}
console.log('• Menjalankan PostgreSQL lokal di port ' + port + '…');
await pg.start();
try { await pg.createDatabase(creds.database); } catch { /* already exists */ }

// Point the app at this DB *before* importing anything that reads config.
process.env.DATABASE_URL = `postgres://${creds.user}:${creds.password}@localhost:${port}/${creds.database}`;
process.env.DATABASE_SSL = 'false';
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'local-dev-secret-please-change';
if (!process.env.PORT) process.env.PORT = '4000';

const { pool } = await import('../db/index.js');
const { migrate } = await import('../db/migrate.js');
await migrate();

// First-run convenience: load the demo warung when the DB is empty.
const { rows } = await pool.query('SELECT 1 FROM users LIMIT 1');
if (rows.length === 0) {
  console.log('• Database kosong — memuat data contoh…');
  const { seed } = await import('../db/seed.js');
  await seed();
}

// Stop the embedded server cleanly on exit.
let stopping = false;
const stop = async () => {
  if (stopping) return; stopping = true;
  console.log('\n• Menghentikan server lokal…');
  try { await pg.stop(); } catch { /* ignore */ }
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Start the API + PWA (server.js connects, re-checks migrations, then listens).
await import('../server.js');
