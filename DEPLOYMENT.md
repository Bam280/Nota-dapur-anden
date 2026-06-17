# Dapur Anden — Panduan Go-Live (Lokal)

Aplikasi sekarang utuh: **frontend sudah tersambung ke backend**, dan backend
menyajikan PWA + API pada satu origin. Jadi cukup **satu** alamat untuk seluruh
aplikasi (mis. `http://localhost:4000`).

```
web-dapur-anden/
├─ frontend/            # PWA (disajikan oleh backend di "/"); React/Babel di vendor/ (offline)
├─ backend/             # API Node/Express + PostgreSQL
├─ Dockerfile          # image: API + PWA jadi satu
├─ docker-compose.yml  # stack lengkap: Postgres + app
└─ .env.example        # konfigurasi compose (JWT_SECRET, dll.)
```

**Offline:** React, ReactDOM, dan Babel sudah di-*vendor* lokal di
`frontend/vendor/` (tidak lagi dari CDN), dan ada *service worker* (`frontend/sw.js`)
yang men-cache app shell. Setelah dibuka sekali, UI tetap bisa dimuat tanpa internet.

---

## Panel Admin (untuk desktop)

Selain aplikasi warung (mobile, di `/`), ada **panel admin** terpisah yang
dioptimalkan untuk browser desktop:

> **Buka `http://localhost:4000/admin`** dan masuk dengan akun admin
> (`admin@dapoeranden.id` / `admin123` dari data contoh).

Di panel admin, pemilik platform dapat:
- **Ringkasan** — total penjualan & nota seluruh warung, tren 7 hari, warung
  teratas, dan nota terbaru lintas warung.
- **Pengguna** — daftar semua akun + statistik (jumlah nota, penjualan, PPN),
  tambah pengguna, atur ulang kata sandi, jadikan/cabut admin, atur PPN
  per-warung, dan hapus akun.
- **Nota** — telusuri **semua nota per bulan**, difilter per warung / pencarian.
- **Pengaturan PPN** — aktif/nonaktif fitur PPN, tarif default global (PPN
  Indonesia 11%), label, dan tombol *terapkan ke semua warung*.

Akses dijaga di server: semua endpoint `/admin/*` butuh akun dengan flag admin
(non-admin mendapat `403`). Untuk mengangkat akun yang sudah ada menjadi admin:

```bash
cd ~/web-dapur-anden/backend
npm run make-admin -- email@anda.id          # jadikan admin
npm run make-admin -- email@anda.id --revoke  # cabut admin
```

> Pemilik warung biasa **tidak** melihat tombol/menu admin di aplikasi mobile —
> panel admin adalah halaman terpisah (`/admin`) yang hanya berguna bila login
> sebagai admin.

---

## Opsi A — `npm run local` (tercepat, tanpa Docker / tanpa instalasi)

Cocok untuk lingkungan Anda (Docker terkunci, tanpa akses sudo). Menjalankan
PostgreSQL **di user-space** (tanpa instalasi sistem), migrasi, isi data contoh
saat pertama kali, lalu menyalakan server.

```bash
cd ~/web-dapur-anden/backend
npm install                 # sekali saja
npm run local               # → http://localhost:4000
```
Saat pertama dijalankan ia mengunduh biner PostgreSQL (butuh internet sekali),
membuat data di `backend/.localpg` (permanen — nota Anda tetap aman antar
restart), dan memuat data contoh:

| Akun | Login | Akses |
| --- | --- | --- |
| Admin platform | `admin@dapoeranden.id` / `admin123` | Panel admin di **`/admin`** |
| Warung demo | `budi@dapoeranden.id` / `rahasia123` | Aplikasi warung di `/` |
| Warung demo 2 | `senja@dapoeranden.id` / `rahasia123` | Aplikasi warung di `/` |

Hentikan dengan `Ctrl+C`. Jalankan lagi kapan saja dengan `npm run local`.

> Ganti port: `LOCAL_PG_PORT=5544 PORT=8080 npm run local`.
> Untuk produksi sungguhan, set `JWT_SECRET` ke string acak terlebih dahulu:
> `JWT_SECRET=$(openssl rand -hex 32) npm run local`.

---

## Opsi B — Docker Compose (untuk deploy lebih permanen)

### 1. Pastikan Docker bisa diakses tanpa sudo
Saat setup, user Anda belum tergabung di grup `docker` (akses ke
`/var/run/docker.sock` ditolak). Perbaiki sekali saja:

```bash
sudo usermod -aG docker $USER          # tambahkan user ke grup docker
# lalu MUAT ULANG sesi grup:
newgrp docker                          # atau tutup & buka lagi terminal WSL
docker run --rm hello-world            # tes: harus jalan tanpa sudo
```

> Pakai Docker Desktop di Windows? Aktifkan **Settings → Resources → WSL
> Integration** untuk distro WSL Anda, lalu buka ulang terminal.

### 2. Siapkan environment & jalankan
```bash
cd ~/web-dapur-anden
cp .env.example .env
# WAJIB ganti JWT_SECRET dengan string acak:
sed -i "s/please-change-me-before-production/$(openssl rand -hex 32)/" .env

docker compose up -d --build
```

Tunggu beberapa detik (build + Postgres siap). Cek:
```bash
docker compose ps
curl -s http://localhost:4000/health      # {"status":"ok",...}
```

Buka **http://localhost:4000** di browser → halaman **Masuk/Daftar**.
Daftar akun baru, atau muat data contoh dulu (langkah 3).

### 3. (Opsional) Isi data contoh
Membuat admin `admin@dapoeranden.id` / `admin123` (akses `/admin`) + dua warung
demo (`budi@…` dan `senja@…`, sandi `rahasia123`) berisi menu & nota:
```bash
docker compose exec app node src/db/seed.js
```

### Perintah harian
```bash
docker compose logs -f app     # lihat log
docker compose restart app     # restart setelah ubah kode (tanpa rebuild)
docker compose up -d --build   # rebuild setelah ubah kode backend
docker compose down            # stop (data tetap aman di volume)
docker compose down -v         # stop + HAPUS database & logo (reset total)
```
Data Postgres & logo tersimpan di volume `dapur_pgdata` / `dapur_uploads`,
jadi tetap ada walau container di-restart.

---

## Production di VPS: domain + HTTPS (Caddy)

Setelah stack berjalan di VPS, pasang **Caddy** sebagai reverse‑proxy agar app
bisa diakses lewat domain Anda dengan **HTTPS otomatis** (Let's Encrypt). Caddy
yang memegang port 80/443; container `app` cukup internal (tidak diekspos ke
internet). File sudah disediakan: `Caddyfile`, `docker-compose.prod.yml`,
`.env.production.example`.

### 1. Arahkan DNS (di Cloudflare)
Di dashboard Cloudflare → **DNS → Records**, buat **A record** ke **IP publik VPS**:

| Type | Name | IPv4 address | Proxy status |
| --- | --- | --- | --- |
| A | `@` (apex `and-than.my.id`) | `IP.PUBLIK.VPS` | **DNS only (awan abu-abu)** |

> **PENTING — pakai "DNS only" (awan abu-abu) dulu**, bukan "Proxied" (awan
> oranye). Dengan DNS-only, Caddy bisa mengambil sertifikat Let's Encrypt
> langsung lewat port 80, dan setup ini bekerja apa adanya. Mengaktifkan proxy
> oranye butuh langkah tambahan (lihat *Opsional: aktifkan proxy Cloudflare* di
> bawah) — dan kalau SSL/TLS mode-nya "Flexible" akan terjadi **redirect loop**
> (`ERR_TOO_MANY_REDIRECTS`).

Tunggu propagasi, lalu pastikan sudah benar:
```bash
dig +short and-than.my.id        # harus mengembalikan IP VPS Anda (bukan IP Cloudflare)
```
> Subdomain juga bisa: ganti `DOMAIN`/`APP_URL` di `.env.production` ke mis.
> `nota.and-than.my.id` dan buat A record `nota`.

### 2. Buka port (firewall)
**a. Firewall di dalam VPS (ufw):**
```bash
sudo ufw allow OpenSSH        # JANGAN sampai terkunci dari SSH
sudo ufw allow 80/tcp         # HTTP (redirect + ACME challenge)
sudo ufw allow 443/tcp        # HTTPS
sudo ufw allow 443/udp        # HTTP/3 (opsional)
sudo ufw enable
sudo ufw status
```
**b. Firewall cloud provider (WAJIB dicek):** GCP, AWS, Azure, Oracle, dll.
punya firewall/Security Group **terpisah** di luar VPS. Buka **80** & **443**
di sana juga. **Jangan** buka port 4000 ke publik — di stack production port itu
memang tidak diekspos (hanya Caddy yang publik).

### 3. Siapkan env & jalankan stack production
```bash
cd ~/web-dapur-anden
docker compose down                       # hentikan stack dev dulu (nama container & volume sama)

cp .env.production.example .env.production
# Edit .env.production:
#   - DOMAIN + APP_URL  → domain Anda (https://…)
#   - JWT_SECRET        → $(openssl rand -hex 32)
#   - POSTGRES_PASSWORD → sandi kuat
#   - ACME_EMAIL        → email Anda
nano .env.production

docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

### 4. Verifikasi
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production ps
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f caddy   # tunggu "certificate obtained"
curl -I https://nota.contoh.id/health     # HTTP/2 200
```
Buka **https://nota.contoh.id** (aplikasi warung) dan **https://nota.contoh.id/admin**
(panel admin) di browser. Sertifikat HTTPS terbit otomatis dalam beberapa detik.

### 5. Buat akun admin asli (sekali)
Daftar akun lewat UI, lalu angkat jadi admin:
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production exec app \
  npm run make-admin -- email-anda@domain.id
```
> Untuk production, **jangan** jalankan `seed` (itu data demo). Cukup daftar akun
> Anda sendiri lalu `make-admin`.

### Perintah harian (production)
```bash
P="docker compose -f docker-compose.prod.yml --env-file .env.production"
$P logs -f app        # log aplikasi
$P up -d --build      # deploy ulang setelah update kode
$P restart caddy      # reload Caddy setelah ubah Caddyfile
$P down               # stop (data & sertifikat tetap aman di volume)
```
> Sertifikat tersimpan di volume `caddy_data` — jangan dihapus agar tidak
> kena rate‑limit Let's Encrypt saat sering re‑deploy.

### Opsional: aktifkan proxy Cloudflare (awan oranye) untuk CDN/DDoS
Setelah situs hidup dengan DNS-only, Anda boleh menyalakan proxy Cloudflare agar
dapat CDN + proteksi DDoS + sembunyikan IP asal. Agar tidak redirect loop:

1. **DNS → Records:** ubah record A jadi **Proxied** (awan oranye).
2. **SSL/TLS → Overview:** set mode ke **Full (strict)** — *bukan* Flexible.
3. **Sertifikat origin** (agar Full strict valid): di Cloudflare **SSL/TLS →
   Origin Server → Create Certificate**, simpan hasilnya sebagai
   `cloudflare/origin.pem` (cert) dan `cloudflare/origin.key` (key) di root repo,
   lalu ganti baris TLS di `Caddyfile`:
   ```caddyfile
   {$DOMAIN} {
       encode zstd gzip
       tls /etc/caddy/origin.pem /etc/caddy/origin.key
       reverse_proxy app:4000
   }
   ```
   dan mount foldernya di service `caddy` (`docker-compose.prod.yml`):
   ```yaml
       volumes:
         - ./Caddyfile:/etc/caddy/Caddyfile:ro
         - ./cloudflare:/etc/caddy:ro   # origin.pem + origin.key
         - caddy_data:/data
         - caddy_config:/config
   ```
   Dengan origin cert, Caddy tak perlu ACME lagi (Let's Encrypt tak bisa
   verifikasi di belakang proxy oranye). Aktifkan **Always Use HTTPS** &
   **Automatic HTTPS Rewrites** di Cloudflare.

> Untuk mulai, **lewati bagian ini** — DNS-only + Caddy auto‑HTTPS sudah cukup
> dan paling sedikit jebakan.

---

## Opsi C — Node + PostgreSQL Anda sendiri (cloud / lokal)

Untuk memakai PostgreSQL Anda sendiri (mis. database cloud gratis Neon /
Supabase, atau Postgres yang sudah terpasang), jalankan backend langsung dengan
Node:

```bash
cd ~/web-dapur-anden/backend
npm install
cp .env.example .env
#  - set DATABASE_URL ke connection string Postgres Anda (Neon/Supabase/lokal)
#  - set DATABASE_SSL=true bila DB cloud
#  - set JWT_SECRET ke string acak (openssl rand -hex 32)

npm run migrate      # buat tabel
npm run seed         # opsional: data contoh
npm start            # API + PWA di http://localhost:4000
```
Backend otomatis menyajikan `../frontend`, jadi cukup buka
`http://localhost:4000`.

> Punya Postgres lokal (mis. `sudo apt install postgresql`)? Cukup arahkan
> `DATABASE_URL` ke sana, langkahnya sama.

---

## Opsi D — Google Cloud Run (serverless, auto-HTTPS)

Cloud Run menjalankan image yang sama (`Dockerfile`). Dua hal yang berbeda dari
lokal karena Cloud Run **stateless** (filesystem hilang tiap restart/scale):

1. **Database** harus eksternal — Cloud SQL for PostgreSQL, atau layanan seperti
   Neon/Supabase. Set `DATABASE_URL` + `DATABASE_SSL=true`.
2. **Logo upload** disimpan ke **Google Cloud Storage**, bukan disk. Aktifkan
   dengan meng-set `GCS_BUCKET`. Tanpa itu, app jatuh ke disk lokal (yang di
   Cloud Run akan hilang). Logo tetap diakses lewat URL same-origin
   `/uploads/<file>` (di-proxy backend), jadi bucket **tidak perlu** publik.

### 1. Siapkan bucket GCS & izin
```bash
PROJECT=$(gcloud config get-value project)
gcloud storage buckets create gs://$PROJECT-dapur-logos --location=asia-southeast2

# Beri service account Cloud Run akses baca/tulis objek di bucket itu.
# (default compute SA; ganti bila pakai SA khusus)
SA="$(gcloud projects describe $PROJECT --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
gcloud storage buckets add-iam-policy-binding gs://$PROJECT-dapur-logos \
  --member="serviceAccount:$SA" --role=roles/storage.objectAdmin
```

### 2. Simpan rahasia & deploy
```bash
# JWT secret di Secret Manager (sekali saja)
printf '%s' "$(openssl rand -hex 32)" | gcloud secrets create dapur-jwt --data-file=-

gcloud run deploy dapur-anden \
  --source . \
  --region asia-southeast2 \
  --allow-unauthenticated \
  --min-instances 1 \
  --set-env-vars "NODE_ENV=production,DATABASE_URL=<connstring>,DATABASE_SSL=true,GCS_BUCKET=$PROJECT-dapur-logos,CORS_ORIGIN=https://<domain-anda>" \
  --set-secrets "JWT_SECRET=dapur-jwt:latest"
```
App memakai **Application Default Credentials** — di Cloud Run otomatis dari
service account yang ter-attach, jadi tak perlu file kunci. Migrasi DB jalan
sendiri saat startup.

> `--min-instances 1` menghindari cold start sekaligus menjaga koneksi pool
> Postgres tetap hangat. Hapus untuk skala ke nol (lebih murah, ada cold start).
> Pakai Cloud SQL? Tambah `--add-cloudsql-instances <conn-name>` dan pakai
> `DATABASE_URL` via Unix socket `/cloudsql/<conn-name>`.

---

## Akses dari HP di jaringan yang sama
Cari IP mesin Anda (`ip addr` / `hostname -I`), lalu buka
`http://<IP-mesin>:4000` dari HP. Karena memakai Web Share API & PWA,
sebaiknya lewat HTTPS untuk fitur penuh (lihat catatan produksi).

## Pasang sebagai aplikasi (PWA)
Di Chrome Android / desktop: menu → **Install app / Tambah ke layar utama**.
Manifest & ikon sudah disertakan.

---

## Sebelum benar-benar publik (checklist produksi)
- [ ] `JWT_SECRET` acak & rahasia (jangan pakai default).
- [ ] `NODE_ENV=production` (sudah default di image Docker).
- [ ] Batasi `CORS_ORIGIN` ke domain Anda (jangan `*`).
- [ ] Pasang HTTPS — taruh reverse proxy (Caddy/Nginx/Traefik) di depan port
      4000. Web Share API & "Install PWA" butuh origin aman (HTTPS).
- [ ] Backup volume `dapur_pgdata` secara berkala.
- [ ] Email reset password: saat ini token reset hanya dikembalikan di mode dev;
      sambungkan layanan email (SMTP) untuk produksi.
- [ ] Login Google masih stub — aktifkan bila diperlukan (butuh kredensial OAuth).

## Masalah umum
| Gejala | Penyebab / solusi |
| --- | --- |
| `permission denied ... docker.sock` | User belum di grup `docker` → lihat Opsi B langkah 1. Atau pakai **Opsi A** (`npm run local`) yang tak butuh Docker. |
| App exit / `Cannot connect to PostgreSQL` | DB belum siap atau `DATABASE_URL` salah. Docker: `docker compose logs db`. |
| Perubahan UI tidak muncul | Service worker men-cache versi lama. Hard-refresh (Ctrl+Shift+R) atau naikkan `CACHE` di `frontend/sw.js`. |
| Login gagal "Tidak bisa terhubung" | Backend tidak jalan / port beda. Cek `curl http://localhost:4000/health`. |
| HTTPS gagal / sertifikat tidak terbit | DNS belum mengarah ke VPS (`dig +short domain`) atau **port 80/443 tertutup** (cek ufw **dan** firewall cloud). Lihat `logs -f caddy`. |
| `502 Bad Gateway` dari Caddy | Container `app` belum sehat. Cek `logs -f app` (biasanya `DATABASE_URL`/DB belum siap). |
| Logo/gambar jadi `http://` (mixed content) | Caddy meneruskan `X-Forwarded-Proto`; pastikan akses lewat domain HTTPS, bukan IP:4000 langsung. |
| Sering re-deploy lalu HTTPS error rate-limit | Jangan hapus volume `caddy_data` (menyimpan sertifikat). |
