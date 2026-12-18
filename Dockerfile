ARG PRISMA_ENGINE_IMAGE=ghcr.io/hivemagnus/hive-prisma-engines:7.10.1-1@sha256:030f6523b24b38412aed0cc8bc6915ab9d98ae52c795e799fb88d3234388cc97
ARG RUNTIME_IMAGE=ghcr.io/hivemagnus/hive-node-runtime:26.15.1-1@sha256:14e2fc452bcad0b0a343da1286384710b0046c3911e6e09202ff632e410ef2cc
FROM ${PRISMA_ENGINE_IMAGE} AS prisma-engine
FROM node:24.22.3-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS base
RUN apt-get update && apt-get install --no-install-recommends -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
FROM base AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY services ./services
RUN npm ci --ignore-scripts
RUN npm run db:generate && npm run build && npm prune --omit=dev --ignore-scripts

# Install the reviewed native schema engine before the app enters the runtime layer.
RUN --network=none --mount=from=prisma-engine,source=/engines,target=/engines,ro \
    --mount=type=bind,source=scripts/install-prisma-engine.mjs,target=/tmp/install-prisma-engine.mjs,ro \
    node /tmp/install-prisma-engine.mjs .

FROM ${RUNTIME_IMAGE} AS runtime
USER 0:0
# Retain the reviewed worker entry path across the shared runtime migration.
RUN ln -s /usr/local/bin/node /usr/bin/node
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=1000:1000 /app /app
COPY --chown=1000:1000 healthcheck.mjs LICENSE NOTICE /app/
USER 1000:1000
RUN --network=none --mount=type=bind,source=scripts/install-prisma-engine.mjs,target=/tmp/install-prisma-engine.mjs,ro \
    node /tmp/install-prisma-engine.mjs . --verify
EXPOSE 4180
ENTRYPOINT ["node", "services/runtime/dist/index.js"]
CMD ["api"]

FROM runtime AS scanner
ENTRYPOINT ["node", "packages/scanner/dist/cli.js"]
