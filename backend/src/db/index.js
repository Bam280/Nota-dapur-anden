// PostgreSQL connection pool + small async query helpers so route/service code
// reads naturally and never has to touch the raw pg client API.
import pg from 'pg';
import { config } from '../config.js';

// pg returns BIGINT/NUMERIC as strings by default to avoid precision loss.
// Our money values fit safely in a JS number (well under 2^53), so parse the
// types we use into numbers for a clean JSON API.
const { types } = pg;
types.setTypeParser(20, (v) => (v === null ? null : Number(v)));   // int8 / BIGINT
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

pool.on('error', (err) => console.error('Unexpected idle pg client error:', err));

// Run a query, return all rows.
export const query = async (text, params = []) => (await pool.query(text, params)).rows;

// Run a query, return the first row (or undefined).
export const queryOne = async (text, params = []) => (await pool.query(text, params)).rows[0];

// Run a statement, return the full result (rowCount, rows from RETURNING, ...).
export const run = (text, params = []) => pool.query(text, params);

// Run `fn(client)` inside a transaction; commits on success, rolls back on throw.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
