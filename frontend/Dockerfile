FROM node:26.14.0-alpine3.24 AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:26.14.0-alpine3.24
WORKDIR /app

# Alpine's security fixes, which reach its repository before the official image is
# rebuilt with them (checked by e2e/scripts/trivy.mjs). The site runs on node alone:
# npm, npx and corepack, with their own dependencies, are removed.
RUN apk upgrade --no-cache     && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# Only the traced standalone output, static assets and public files; no source or dev dependencies.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# Files served as they are (share image, loading art): the standalone output leaves them out.
COPY --from=build --chown=node:node /app/public ./public

USER node

EXPOSE 3000

# A file the server answers without rendering a page or calling the API (the home
# page every 10 seconds meant thousands of renders a day with no visitor), every
# 30 seconds once up and every 2 seconds while starting.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=2s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/favicon.ico').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

CMD ["node", "server.js"]
