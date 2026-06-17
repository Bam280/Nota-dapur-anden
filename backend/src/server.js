import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/index.js';
import { migrate } from './db/migrate.js';

async function start() {
  // Verify the DB is reachable, then ensure the schema exists (idempotent).
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    console.error('✗ Cannot connect to PostgreSQL:', err.message);
    console.error('  Check DATABASE_URL in .env, or run `docker compose up -d`.');
    process.exit(1);
  }
  await migrate();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`✓ Dapur Anden API listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down…`);
    server.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
