FROM node:22-alpine AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM manifests AS builder
RUN npm ci --ignore-scripts --no-audit --no-fund -w @1coe/shared -w @1coe/api
COPY tsconfig.base.json ./
COPY packages/shared/ packages/shared/
COPY apps/api/ apps/api/
RUN npm run build -w @1coe/shared && npm run build -w @1coe/api

FROM manifests AS runner
ENV NODE_ENV=production PORT=8080
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund -w @1coe/shared -w @1coe/api && npm cache clean --force
COPY --from=builder /app/packages/shared/dist packages/shared/dist
COPY --from=builder /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" || exit 1
CMD ["node", "dist/index.js"]
