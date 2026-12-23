# ABOUTME: Multi-stage image for the Cool Beans API and worker (PRD §18) — Node on Alpine.
# ABOUTME: Build target selects api or worker; both share the pruned monorepo install.

# What the running services start from: Node, without the tools that install packages.
FROM node:26.15.1-alpine AS node-only
RUN rm -rf /usr/local/lib/node_modules /opt/yarn-v* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg

FROM node:26.15.1-alpine AS base
RUN corepack enable
WORKDIR /app

FROM base AS installer
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml .npmrc turbo.json tsconfig.json biome.json ./
COPY apps ./apps
COPY packages ./packages
RUN pnpm install --frozen-lockfile

FROM installer AS builder
# The marketing site (apps/www) deploys to Cloudflare Pages, never into this image —
# skipping its Astro build keeps the api/worker image lean and fast.
RUN pnpm exec turbo build --filter='!@coolbeans/www'

# The built tree with only the packages its programs import: the API, the worker, the
# migrate CLI and the beans CLI. pnpm cannot prune a workspace in place, so the development
# install is removed and a production one for those programs and the workspace packages
# they depend on takes its place. Lifecycle scripts stay off: the root "prepare" calls
# husky, a development tool this install leaves out.
FROM builder AS production
RUN find . -name node_modules -type d -prune -exec rm -rf {} + \
    && pnpm install --frozen-lockfile --prod --ignore-scripts \
       --filter '@coolbeans/api...' --filter '@coolbeans/worker...' --filter '@coolbeans/cli...'

FROM node-only AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=production /app ./
RUN addgroup -S app && adduser -S app -G app && mkdir -p /app/data && chown -R app:app /app/data
USER app
EXPOSE 3000
# Default runs the API. Migrations are not applied here: the same image runs the migrate
# CLI as a one-shot service (compose) or Job (k8s). Override CMD for that and for the worker.
CMD ["node", "apps/api/dist/node.js"]
