// Storage abstraction for uploaded logos.
//
// Picks a backend from configuration so the same code runs everywhere:
//   • GCS_BUCKET set  → Google Cloud Storage (stateless hosts like Cloud Run,
//     whose local filesystem is ephemeral and not shared across instances).
//   • otherwise        → local disk under UPLOAD_DIR (npm run local / Docker).
//
// Logos are served back through the app's /uploads/:name proxy and embedded in
// PDFs, so the rest of the code only deals with a bare filename — the same value
// stored in settings.logo_path — regardless of which backend is active.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const contentTypeFor = (name) => MIME[path.extname(name).toLowerCase()] || 'application/octet-stream';
const CACHE_CONTROL = 'public, max-age=86400';

// Reject anything that could escape the storage namespace (path traversal).
// Our filenames are always generated as `logo_<id>_<hex>.<ext>`.
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;
export const isSafeName = (name) =>
  typeof name === 'string' && name.length <= 128 && !name.includes('..') && SAFE_NAME.test(name);

function diskBackend() {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const full = (name) => path.join(config.uploadDir, name);
  return {
    mode: 'disk',
    async save(name, buffer) {
      await fsp.writeFile(full(name), buffer);
    },
    async delete(name) {
      await fsp.rm(full(name), { force: true }).catch(() => {});
    },
    async read(name) {
      try {
        const buffer = await fsp.readFile(full(name));
        return { buffer, contentType: contentTypeFor(name), cacheControl: CACHE_CONTROL };
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
  };
}

async function gcsBackend() {
  // Imported lazily so disk-only deployments never need the GCS SDK at runtime.
  // Uses Application Default Credentials — on Cloud Run that's the attached
  // service account (no key file needed).
  const { Storage } = await import('@google-cloud/storage');
  const bucket = new Storage().bucket(config.gcsBucket);
  return {
    mode: 'gcs',
    async save(name, buffer, contentType) {
      await bucket.file(name).save(buffer, {
        resumable: false,
        contentType: contentType || contentTypeFor(name),
        metadata: { cacheControl: CACHE_CONTROL },
      });
    },
    async delete(name) {
      await bucket.file(name).delete({ ignoreNotFound: true }).catch(() => {});
    },
    async read(name) {
      try {
        const [buffer] = await bucket.file(name).download();
        return { buffer, contentType: contentTypeFor(name), cacheControl: CACHE_CONTROL };
      } catch (err) {
        if (err.code === 404) return null;
        throw err;
      }
    },
  };
}

export const storage = config.gcsBucket ? await gcsBackend() : diskBackend();
