# Single image: Node API that also serves the static PWA (frontend/).
# Built from the repo root so it can copy both backend/ and frontend/.
FROM node:22-alpine

WORKDIR /app

# Install backend production dependencies first (better layer caching).
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --omit=dev

# App source.
COPY backend ./backend
COPY frontend ./frontend

ENV NODE_ENV=production
ENV PORT=4000
ENV PUBLIC_DIR=/app/frontend
ENV UPLOAD_DIR=/app/data/uploads

# Persisted uploads live here (mount a volume on it).
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data
USER node

WORKDIR /app/backend
EXPOSE 4000

# server.js connects to Postgres, applies migrations, then listens.
CMD ["node", "src/server.js"]
