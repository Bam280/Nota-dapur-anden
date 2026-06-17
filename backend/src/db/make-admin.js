// Promote (or demote) an existing account to platform admin.
//   node src/db/make-admin.js <email>            → grant admin
//   node src/db/make-admin.js <email> --revoke    → revoke admin
import { pool, queryOne, run } from './index.js';

const email = (process.argv[2] || '').trim().toLowerCase();
const revoke = process.argv.includes('--revoke');

if (!email) {
  console.error('Usage: node src/db/make-admin.js <email> [--revoke]');
  process.exit(1);
}

const user = await queryOne('SELECT id, email, is_admin FROM users WHERE email = $1', [email]);
if (!user) {
  console.error(`✗ Tidak ada pengguna dengan email "${email}"`);
  await pool.end();
  process.exit(1);
}

await run('UPDATE users SET is_admin = $1 WHERE id = $2', [!revoke, user.id]);
console.log(`✓ ${email} ${revoke ? 'bukan lagi admin' : 'sekarang admin'} (akses /admin)`);
await pool.end();
