# Dapur Anden — Backend API

REST API for **Dapur Anden**, the digital receipt generator for Indonesian UMKM
(small food businesses). It powers the existing PWA frontend: authentication,
receipt CRUD with authoritative server-side totals, sales dashboard/report
aggregation, restaurant settings + logo upload, a reusable menu, and PDF export.

- **Runtime:** Node.js (ESM) + Express
- **Database:** PostgreSQL (via `pg`)
- **Auth:** Email/password — bcrypt hashing + JWT, with a forgot/reset flow

## Quick start

```bash
cd backend
npm install
cp .env.example .env          # set JWT_SECRET; DATABASE_URL defaults to the compose DB

docker compose up -d          # starts PostgreSQL 16 on localhost:5432
npm run migrate               # create tables
npm run seed                  # optional: load a demo warung with sample data

npm run dev                   # API on http://localhost:4000  (auto-reload)
# or: npm start
```

No Docker? Point `DATABASE_URL` at any existing/hosted PostgreSQL and run
`npm run migrate`. Set `DATABASE_SSL=true` for most hosted providers.

**Demo login** (after `npm run seed`): `budi@dapoeranden.id` / `rahasia123`.

## Configuration (`.env`)

| Var | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port |
| `NODE_ENV` | `development` | `production` hides error details & hardens secrets |
| `DATABASE_URL` | `postgres://dapur:dapur@localhost:5432/dapur_anden` | Postgres connection string |
| `DATABASE_SSL` | `false` | Set `true` if the DB requires SSL |
| `JWT_SECRET` | dev placeholder | **Must be set in production** (signs JWTs) |
| `JWT_EXPIRES_IN` | `7d` | Access-token lifetime |
| `UPLOAD_DIR` | `./data/uploads` | Where uploaded logos are stored |
| `CORS_ORIGIN` | `*` | Comma-separated allowed origins (lock down in prod) |
| `APP_URL` | `http://localhost:4000` | Base URL used in password-reset links |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start with `--watch` auto-reload |
| `npm start` | Start the server |
| `npm run migrate` | Apply `src/db/schema.sql` (idempotent) |
| `npm run seed` | Load/reset the demo warung (mirrors the frontend mock data) |

## Data model

Money is stored as **integer rupiah** (`BIGINT`); timestamps are `TIMESTAMPTZ`.
Every child table cascade-deletes from `users`, so per-user isolation holds by
construction. Receipt totals are denormalized onto the `receipts` row so the
dashboard never re-sums line items.

`users` · `settings` (1:1 warung profile + invoice counter) · `menu_items` ·
`receipts` · `receipt_items` · `password_resets`. Full DDL: `src/db/schema.sql`.

## API reference

Base URL: `http://localhost:4000`. All protected routes require
`Authorization: Bearer <jwt>` and are scoped to the authenticated user. Errors
return `{ "error": "message" }` with an appropriate HTTP status.

### Auth — `/auth` (public unless noted)

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ email, password, namaWarung? }` | Creates user + default settings → `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | → `{ token, user }` |
| GET | `/auth/me` | — | 🔒 current user |
| POST | `/auth/logout` | — | 🔒 client discards the token |
| POST | `/auth/forgot-password` | `{ email }` | Always 200; in dev returns `{ resetToken, resetLink }` |
| POST | `/auth/reset-password` | `{ token, password }` | Consumes a reset token |

### Receipts — `/receipts` 🔒

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/receipts?search=&limit=&offset=` | Newest-first, paginated; `search` matches customer or invoice no. |
| GET | `/receipts/:id` | Single receipt with items |
| POST | `/receipts` | Create — see body below |
| PUT | `/receipts/:id` | Replace customer/date/items/tax; totals recomputed |
| DELETE | `/receipts/:id` | — |
| GET | `/receipts/:id/pdf` | Streams a printable `application/pdf` |

Create/update body:

```json
{
  "customer": "Bu Siti",
  "issuedAt": "2026-06-16T11:42:00+07:00",
  "taxRate": 10,
  "paymentMethod": "Tunai",
  "items": [
    { "name": "Nasi Goreng Spesial", "qty": 2, "price": 25000 },
    { "name": "Es Teh Manis", "qty": 3, "price": 6000 }
  ]
}
```

`customer`, `issuedAt` (defaults to now), `taxRate` (defaults to the warung's
setting) and `paymentMethod` are optional. **`subtotal`, `taxAmount` and `total`
are always computed on the server** and any client-supplied values are ignored —
this is the single source of truth for receipt math. Invoice numbers are
allocated per user as `INV-DDMM-NNNN`.

### Dashboard — `/dashboard` 🔒

| Method | Path | Returns |
| --- | --- | --- |
| GET | `/dashboard?tz=<min>` | `{ today, month, year, week[] }` — each period has `total`, `count`, `trend` (% vs previous period); `week` is the last 7 days |
| GET | `/dashboard/report?period=day\|week\|month\|year` | `totalSales`, `receiptCount`, `avgPerReceipt`, `customers`, `topItems[]` |

`tz` is minutes east of UTC for period boundaries; defaults to **420 (WIB)**.

### Settings — `/settings` 🔒

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/settings` | Warung profile (`nama, alamat, telp, pajak, mata, logoUrl, …`) |
| PUT | `/settings` | Partial update of any profile field |
| POST | `/settings/logo` | `multipart/form-data` field **`logo`** (PNG/JPG/WEBP ≤ 2MB) → returns `logoUrl` |

### Menu — `/menu` 🔒

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/menu` | Reusable items for the "Dari Menu" picker |
| POST | `/menu` | `{ name, price }` (unique name per user) |
| PUT | `/menu/:id` | Update name/price |
| DELETE | `/menu/:id` | — |

### Admin — `/admin` 🛡️ (requires an account with `is_admin = true`)

Platform-owner endpoints that span **all** users; non-admins get `403`. The
desktop panel that consumes these is served at **`/admin`** (`frontend/admin.html`).

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/overview` | Platform totals, today/month/year + trend, 7-day series, top warungs, recent receipts (`?tz=<min>`) |
| GET | `/admin/users` | All users + stats (`?search=&sort=sales\|receipts\|newest\|name`) |
| POST | `/admin/users` | `{ email, password, namaWarung, isAdmin }` |
| GET | `/admin/users/:id` | User detail + profile + recent receipts |
| PATCH | `/admin/users/:id` | `{ isAdmin?, nama?, pajak? }` (can't demote yourself) |
| POST | `/admin/users/:id/password` | `{ password }` — set a new password |
| DELETE | `/admin/users/:id` | Cascade-delete (can't delete yourself) |
| GET | `/admin/receipts` | Platform-wide receipts (`?month=YYYY-MM&userId=&search=&limit=&offset=`) |
| GET | `/admin/receipts/months` | Distinct months with receipt counts (picker) |
| GET | `/admin/config` | Global PPN config `{ ppnEnabled, ppnRate, ppnLabel }` |
| PUT | `/admin/config` | Update global PPN config |
| POST | `/admin/config/apply-ppn` | Set every warung's default PPN to the global rate |

> Promote an account from the CLI: `npm run make-admin -- <email>` (`--revoke` to undo).

### `GET /health` — public liveness probe.

## Example session (curl)

```bash
API=http://localhost:4000
TOKEN=$(curl -s $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"budi@dapoeranden.id","password":"rahasia123"}' | jq -r .token)

curl -s $API/dashboard -H "Authorization: Bearer $TOKEN" | jq .

curl -s $API/receipts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"customer":"Pak Andre","taxRate":10,
       "items":[{"name":"Ayam Bakar Madu","qty":1,"price":32000}]}' | jq .

curl -s "$API/receipts/1/pdf" -H "Authorization: Bearer $TOKEN" -o nota.pdf
```

## Notes & scope

- **Export/Share:** PDF export is generated server-side (`GET /receipts/:id/pdf`).
  Image export and native sharing are handled client-side by the PWA via canvas
  and the Web Share API, matching how the UI is already wired (PRD §5).
- **Google sign-in:** Out of scope for this version — the UI's "Lanjut dengan
  Google" button is a visual stub. Only email/password auth is implemented.
- **Email delivery:** `forgot-password` generates a hashed, expiring reset token
  but no mail provider is wired up; in development the token is returned in the
  response so the flow is testable. Plug in an email service for production.
- **Frontend wiring:** The React PWA in `../frontend` is now fully wired to this
  API (`frontend/api.jsx`) — real login/register, receipts, dashboard, settings,
  logo upload and PDF download. In production the backend also **serves** the PWA
  on the same origin (`/`), so no separate web server or CORS config is needed.
- **Going live locally:** see [`../DEPLOYMENT.md`](../DEPLOYMENT.md) for the
  one-command Docker Compose stack (Postgres + app) and a no-Docker fallback.
