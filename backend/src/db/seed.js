// Seeds demo data so every screen — including the desktop admin panel — has
// realistic, cross-warung data to work against:
//   • a platform admin (admin@dapoeranden.id / admin123)
//   • two warungs with menus + receipts (so "top warung", user management and
//     the monthly nota list are populated).
// Idempotent: re-running wipes and recreates these accounts.
import bcrypt from 'bcryptjs';
import { pool, run, queryOne } from './index.js';
import { migrate } from './migrate.js';
import { createReceipt } from '../services/receipts.js';

const ADMIN = { email: 'admin@dapoeranden.id', password: 'admin123', nama: 'Admin Dapoer Anden' };

// Warung 1 — mirrors the frontend mock data (lib.jsx). This is the demo login.
const WARUNG_A = {
  email: 'budi@dapoeranden.id',
  password: 'rahasia123',
  settings: {
    nama: 'Dapoer Anden', sejak: 2006,
    alamat: 'Jl. Melati No. 12, Sukajadi, Bandung',
    telp: '0812-3456-7890', email: 'halo@dapoeranden.id',
    pajak: 10, mata: 'Rp',
  },
  menu: {
    'Nasi Goreng Spesial': 25000, 'Ayam Bakar Madu': 32000, 'Mie Ayam Bakso': 22000,
    'Soto Ayam Kampung': 24000, 'Nasi Uduk Komplit': 20000, 'Sate Ayam (10 tusuk)': 28000,
    'Gado-gado': 18000, 'Ayam Geprek Sambal': 23000, 'Es Teh Manis': 6000,
    'Es Jeruk Peras': 9000, 'Jus Alpukat': 15000, 'Kerupuk': 3000,
  },
  // [customer, localDateTime (WIB), [[itemName, qty], ...]]
  receipts: [
    ['Bu Siti', '2026-06-16T11:42', [['Nasi Goreng Spesial', 2], ['Es Teh Manis', 2], ['Kerupuk', 2]]],
    ['Pak Andre', '2026-06-16T10:05', [['Ayam Bakar Madu', 1], ['Nasi Uduk Komplit', 1], ['Es Jeruk Peras', 2]]],
    ['', '2026-06-16T08:58', [['Soto Ayam Kampung', 3], ['Es Teh Manis', 3]]],
    ['Mbak Rani', '2026-06-15T19:20', [['Sate Ayam (10 tusuk)', 2], ['Nasi Goreng Spesial', 1], ['Jus Alpukat', 2]]],
    ['Keluarga Wijaya', '2026-06-15T13:10', [['Ayam Geprek Sambal', 4], ['Es Teh Manis', 4], ['Kerupuk', 4]]],
    ['Pak Joko', '2026-06-15T12:33', [['Mie Ayam Bakso', 2], ['Gado-gado', 1], ['Es Jeruk Peras', 1]]],
    ['', '2026-06-14T18:47', [['Nasi Goreng Spesial', 1], ['Ayam Bakar Madu', 1], ['Es Teh Manis', 2]]],
    ['Bu Endang', '2026-06-14T12:15', [['Nasi Uduk Komplit', 2], ['Soto Ayam Kampung', 1], ['Jus Alpukat', 1]]],
    ['Pak Hadi', '2026-05-28T12:05', [['Ayam Bakar Madu', 2], ['Es Teh Manis', 2]]],
    ['Bu Lina', '2026-05-12T18:30', [['Nasi Goreng Spesial', 3], ['Kerupuk', 3], ['Es Jeruk Peras', 3]]],
  ],
};

// Warung 2 — a small coffee shop, different profile (no PPN), so the admin views
// show variety across multiple warungs.
const WARUNG_B = {
  email: 'senja@dapoeranden.id',
  password: 'rahasia123',
  settings: {
    nama: 'Kopi Senja', sejak: 2021,
    alamat: 'Jl. Riau No. 88, Bandung',
    telp: '0857-1122-3344', email: 'halo@kopisenja.id',
    pajak: 0, mata: 'Rp',
  },
  menu: {
    'Kopi Susu Gula Aren': 22000, 'Americano': 18000, 'Cappuccino': 26000,
    'Matcha Latte': 28000, 'Croissant': 20000, 'Roti Bakar Coklat': 16000,
    'Air Mineral': 5000,
  },
  receipts: [
    ['Dina', '2026-06-16T09:15', [['Kopi Susu Gula Aren', 2], ['Croissant', 1]]],
    ['', '2026-06-16T15:40', [['Cappuccino', 1], ['Matcha Latte', 1], ['Roti Bakar Coklat', 1]]],
    ['Reza', '2026-06-15T14:10', [['Americano', 2], ['Air Mineral', 1]]],
    ['Komunitas Buku', '2026-06-13T16:00', [['Kopi Susu Gula Aren', 5], ['Croissant', 5]]],
    ['', '2026-05-30T10:20', [['Matcha Latte', 2], ['Roti Bakar Coklat', 2]]],
  ],
};

async function createWarung(w) {
  await run('DELETE FROM users WHERE email = $1', [w.email]);
  const hash = await bcrypt.hash(w.password, 10);
  const { rows: [user] } = await run(
    'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
    [w.email, hash],
  );
  const s = w.settings;
  await run(
    `INSERT INTO settings (user_id, nama, sejak, alamat, telp, email, pajak, mata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [user.id, s.nama, s.sejak, s.alamat, s.telp, s.email, s.pajak, s.mata],
  );
  for (const [name, price] of Object.entries(w.menu)) {
    await run('INSERT INTO menu_items (user_id, name, price) VALUES ($1, $2, $3)', [user.id, name, price]);
  }
  // Insert oldest-first so the per-user invoice sequence reads chronologically.
  for (const [customer, localDt, items] of [...w.receipts].reverse()) {
    await createReceipt(user.id, {
      customer,
      issuedAt: `${localDt}:00+07:00`, // pin to WIB so dashboard buckets are correct
      taxRate: s.pajak,
      paymentMethod: 'Tunai',
      items: items.map(([itemName, qty]) => ({ name: itemName, qty, price: w.menu[itemName] })),
    }, s.pajak);
  }
  return user.id;
}

export async function seed() {
  await migrate();

  // Platform admin (no warung activity of its own; just an account + profile).
  await run('DELETE FROM users WHERE email = $1', [ADMIN.email]);
  const adminHash = await bcrypt.hash(ADMIN.password, 10);
  const { rows: [admin] } = await run(
    'INSERT INTO users (email, password_hash, is_admin) VALUES ($1, $2, true) RETURNING id',
    [ADMIN.email, adminHash],
  );
  await run('INSERT INTO settings (user_id, nama, email) VALUES ($1, $2, $3)', [admin.id, ADMIN.nama, ADMIN.email]);

  await createWarung(WARUNG_A);
  await createWarung(WARUNG_B);

  const totals = await queryOne('SELECT COUNT(*)::int AS users FROM users');
  const receipts = await queryOne('SELECT COUNT(*)::int AS n FROM receipts');
  console.log('✓ Seeded platform data');
  console.log(`  admin login: ${ADMIN.email} / ${ADMIN.password}  →  /admin`);
  console.log(`  warung login: ${WARUNG_A.email} / ${WARUNG_A.password}`);
  console.log(`  warung login: ${WARUNG_B.email} / ${WARUNG_B.password}`);
  console.log(`  ${totals.users} users, ${receipts.n} receipts`);
  return { admin: ADMIN.email, demo: WARUNG_A.email, receipts: receipts.n };
}

// Run directly: `npm run seed`. Imported elsewhere (local runner) it won't auto-run.
if (import.meta.url === `file://${process.argv[1]}`) {
  seed()
    .then(() => pool.end())
    .catch((err) => {
      console.error('✗ Seed failed:', err);
      pool.end();
      process.exit(1);
    });
}
