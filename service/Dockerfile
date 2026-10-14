# syntax=docker/dockerfile:1
FROM node:24.11.1-alpine3.22 AS build
WORKDIR /workspace
COPY package.json package-lock.json .npmrc ./
COPY blueprint/package.json blueprint/
COPY contracts/package.json contracts/
COPY infra/package.json infra/
COPY service/package.json service/
COPY ci/package.json ci/
COPY scorecard/package.json scorecard/
RUN npm ci --workspace @cpk/service --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY contracts/src contracts/src
COPY service/src service/src
COPY service/build.mjs service/build.mjs
RUN node service/build.mjs

FROM node:24.11.1-alpine3.22 AS runtime
ARG APP_VERSION=0.1.0
LABEL org.opencontainers.image.title="cloud-platform-kit reference service" \
      org.opencontainers.image.version="${APP_VERSION}"
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
RUN addgroup -g 10001 -S app && adduser -u 10001 -S -G app -H -s /sbin/nologin app
COPY --from=build --chown=10001:10001 /workspace/service/dist ./dist
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 CMD ["node", "dist/healthcheck.mjs"]
CMD ["node", "--enable-source-maps", "dist/server.mjs"]
