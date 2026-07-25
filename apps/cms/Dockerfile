# syntax=docker/dockerfile:1
#
# GoGoCash Learn CMS (Payload 3 / Next.js standalone).
# BUILD CONTEXT = monorepo ROOT:
#   docker build -f apps/cms/Dockerfile -t gogocash-cms .

FROM node:26-slim AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
COPY apps/cms/package.json ./apps/cms/package.json
COPY scripts ./scripts
COPY packages ./packages

RUN npm install --global npm@10.9.8 \
 && npm ci --legacy-peer-deps --include=dev

COPY apps/cms ./apps/cms

ARG PAYLOAD_PUBLIC_SERVER_URL
ENV PAYLOAD_PUBLIC_SERVER_URL=$PAYLOAD_PUBLIC_SERVER_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
# Placeholder secret for next build only — runtime overrides via Railway vars.
ENV PAYLOAD_SECRET=build-time-placeholder-not-for-production
ENV DATABASE_URI=mongodb://127.0.0.1:27017/gogocash-learn-build

RUN npm run build -w @gogocash/cms

FROM node:26-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080

RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/cms/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/cms/.next/static ./apps/cms/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/cms/public ./apps/cms/public

USER nextjs
EXPOSE 8080
CMD ["node", "apps/cms/server.js"]
