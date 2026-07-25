# @gogocash/cms — GoGoCash Learn CMS

Payload 3 headless CMS for the marketing Learn hub (`https://gogocash.co/learn`).

- **Admin:** `/admin`
- **REST:** `/api/learn-articles`, `/api/learn-categories`, `/api/media`
- **Health:** `/health`

Content is consumed by [`gogocash-landing-page`](https://github.com/mygogocash/gogocash-landing-page) at **static build time**. Publishing in Payload requires a landing redeploy until that site moves off static export.

## Local

```bash
# From monorepo root
cp apps/cms/.env.example apps/cms/.env
# Set PAYLOAD_SECRET + DATABASE_URI (dedicated DB, e.g. gogocash-learn)

npm install
npm run dev -w @gogocash/cms
# http://localhost:3002/admin
```

### GitBook import (API-first)

Coordinates (GitBook MCP): org `XBOW0lbQBGPONEGmpmFV`, site `site_qQtG8`, space `W1hAeEGPXD0ZWI9rIIBz` → [gogocash.gitbook.io/doc](https://gogocash.gitbook.io/doc/).

```bash
# Preferred: GitBook API (Bearer token) — imports Thai pages whose public path is …/undefined
GITBOOK_API_TOKEN=… DRY_RUN=1 npm run seed:learn-from-gitbook -w @gogocash/cms
GITBOOK_API_TOKEN=… PUBLISH=1 npm run seed:learn-from-gitbook -w @gogocash/cms

# Fallback without token: public llms.txt (skips /undefined stubs)
DRY_RUN=1 npm run seed:learn-from-gitbook -w @gogocash/cms
```

Stable re-import key: `gitbookPageId`. Thai children get `-th` article slug; locale titles like `ภาษาไทย` become `{Parent} (ภาษาไทย)`.

## Railway

- Dockerfile: `apps/cms/Dockerfile` (build context = monorepo root)
- Config: `apps/cms/railway.json` — sleep off, 1 replica, health `/health`
- Required vars: `DATABASE_URI`, `PAYLOAD_SECRET`, `PAYLOAD_PUBLIC_SERVER_URL`

Use a **dedicated** Mongo database (e.g. `gogocash-learn`). Never point at the money-path API Mongo.

## Collections

| Slug | Role |
|------|------|
| `learn-categories` | GitBook-style sections |
| `learn-articles` | Guides (Markdown `content`, drafts) |
| `media` | Uploads |
| `users` | Admin auth |

## Supersedes

[`strapi-learn-cms`](https://github.com/mygogocash/strapi-learn-cms) (GCP Cloud Run + Cloud SQL). Landing env should use `PAYLOAD_URL` / `PAYLOAD_API_TOKEN` instead of `STRAPI_*`.
