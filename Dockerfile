# THE ARCANA 5.0 — Commercial Edition Production Image
# Multi-stage reproducible Node.js container compatible with Google Cloud Run & Express backend.
# NOTE: Pure static hosting is NOT supported — Express API, Auth, PayOS Webhooks, Usage Ledger,
#       and Server-side Private Corpus Runtime require this Node.js container + Managed PostgreSQL.

FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies reproducibly (respecting Vite 8 optional esbuild peer range)
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Copy source, build config, migrations, and private compiled Corpus V5 runtime artifact
COPY tsconfig.json vite.config.ts index.html server.ts ./
COPY src ./src
COPY server ./server
COPY scripts ./scripts
COPY public ./public
COPY migrations ./migrations
COPY knowledge/runtime ./knowledge/runtime
COPY knowledge/manifests ./knowledge/manifests
COPY knowledge/derived-v5 ./knowledge/derived-v5
COPY knowledge/evaluation ./knowledge/evaluation

# Production build gate: verifies SHA-256 of private Corpus V5 runtime bundle BEFORE Vite bundle
# Fails fast if private corpus runtime is missing or tampered (CORPUS_NOT_AVAILABLE).
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080
# Real PayOS payments stay OFF until owner completes legal/merchant review and explicitly opts in
ENV PAYOS_LIVE_ENABLED=false
ENV ARCANA_AI_KILL_SWITCH=false

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps && npm cache clean --force

# Copy only runtime files — NEVER copy knowledge/source-v3.1 raw ZIPs or local .env files
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/shared ./src/shared
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/knowledge/runtime ./knowledge/runtime
COPY --from=builder /app/knowledge/manifests ./knowledge/manifests
COPY --from=builder /app/knowledge/derived-v5 ./knowledge/derived-v5
COPY --from=builder /app/knowledge/evaluation ./knowledge/evaluation

# Ensure non-root writable data directory for runtime prompt/config state if needed
RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "--import", "tsx", "server.ts"]
