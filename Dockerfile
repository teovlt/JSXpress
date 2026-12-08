# syntax=docker/dockerfile:1

# One image: a single Node process serves the API and the built site. MongoDB runs beside it (compose.yaml).

ARG NODE_VERSION=26
ARG PNPM_VERSION=12.26.0

# ---- 1. Front-end build (Vite + React) ----
FROM node:${NODE_VERSION}-alpine AS web
ARG PNPM_VERSION
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
RUN pnpm install --frozen-lockfile --filter jsxpress
COPY . .
RUN pnpm build

# ---- 2. API dependencies (production only) ----
FROM node:${NODE_VERSION}-alpine AS api-deps
ARG PNPM_VERSION
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
RUN pnpm install --frozen-lockfile --prod --filter server

# ---- 3. Runtime ----
# Node runs the TypeScript sources directly (type stripping): there is no API build step
FROM node:${NODE_VERSION}-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    STATIC_DIR=/app/dist \
    BACKUP_DIR=/backups
WORKDIR /app/server
COPY --from=api-deps /app/node_modules /app/node_modules
COPY --from=api-deps /app/server/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
# Pages list shared with the front-end (server/src/app.ts imports ../../shared)
COPY shared /app/shared
COPY --from=web /app/dist /app/dist
# Owned by the app's user, so the volume mounted here (compose.yaml) is writable
RUN mkdir -p /backups && chown node:node /backups
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
CMD ["node", "src/index.ts"]
