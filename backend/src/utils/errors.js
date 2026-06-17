// Lightweight HTTP error type + async wrapper so route handlers can `throw`
// and let the central error middleware format the response.

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const unauthorized = (msg = 'Tidak terautentikasi') => new HttpError(401, msg);
export const forbidden = (msg = 'Akses ditolak') => new HttpError(403, msg);
export const notFound = (msg = 'Tidak ditemukan') => new HttpError(404, msg);
export const conflict = (msg) => new HttpError(409, msg);

// Wrap an async handler so rejected promises reach Express' error pipeline.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
