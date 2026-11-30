# =============================================================================
# ZENTRA AI — Multi-stage Dockerfile
# =============================================================================
# Stage 1 (deps)    : Install production + dev dependencies.
# Stage 2 (builder) : Generate Prisma client, build Next.js standalone output.
# Stage 3 (runner)  : Minimal runtime image — only the built artifacts.
# =============================================================================

# ── Stage 1: deps ─────────────────────────────────────────────────────────────
FROM node:22-alpine AS deps

# openssl  → required by Prisma query engine on Alpine Linux
# libc6-compat → needed for some Node native modules on Alpine
RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

COPY package.json package-lock.json ./

# Copy prisma/schema.prisma BEFORE npm ci.
# package.json has "postinstall": "prisma generate" which needs schema.prisma.
# Without this, npm ci fails with "prisma/schema.prisma: file not found".
COPY prisma ./prisma

# npm ci installs exact versions from package-lock.json — faster & reproducible
# PRISMA_SKIP_POSTINSTALL_GENERATE skips the auto `prisma generate` here;
# we run a full `npx prisma generate` in the builder stage instead, once all
# source files are present.
RUN PRISMA_SKIP_POSTINSTALL_GENERATE=1 npm ci

# ── Stage 2: builder ──────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

# Reuse node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy the rest of the source
COPY . .

# Generate Prisma client (schema.prisma → ./node_modules/.prisma)
RUN npx prisma generate

# Build Next.js with output: 'standalone' (set in next.config.ts)
RUN npm run build

# ── Stage 3: runner ───────────────────────────────────────────────────────────
FROM node:22-alpine AS runner

RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create a non-root system user/group for security
RUN addgroup --system --gid 1001 nodejs
RUN adduser  --system --uid 1001 nextjs

# ── Copy standalone server bundle ────────────────────────────────────────────
# Next.js standalone output includes server.js + a trimmed node_modules suited
# only for running the HTTP server. It deliberately strips the Prisma CLI and
# its colocated WASM files (prisma_schema_build_bg.wasm etc.), so we must
# overlay the full node_modules from builder afterward.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./

# ── Overlay the FULL node_modules from builder ───────────────────────────────
# Prisma 6.x ships WASM files (prisma_schema_build_bg.wasm) colocated with
# the CLI binary inside node_modules/.bin/ and node_modules/prisma/build/.
# Copying only node_modules/.bin/prisma (a symlink) leaves those WASM siblings
# behind → ENOENT at startup when `prisma db push` runs.
# Copying the entire node_modules from builder guarantees every Prisma CLI
# asset, query engine, and generated client is present in the runner image.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

# ── Copy static assets (not included in standalone) ─────────────────────────
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# ── Copy public directory ────────────────────────────────────────────────────
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# ── Copy Prisma schema for `prisma db push` on startup ───────────────────────
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma

USER nextjs

EXPOSE 3000

# On container start:
#   1. prisma db push --skip-generate  → creates / migrates all tables in the DB
#   2. node server.js                  → starts the Next.js production server
CMD ["sh", "-c", "node_modules/.bin/prisma db push --skip-generate && node server.js"]
