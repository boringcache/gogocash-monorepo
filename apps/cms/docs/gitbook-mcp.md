# GitBook MCP ↔ Learn CMS

## Live space (MCP-discovered)

| Resource | ID |
|----------|-----|
| Organization | `XBOW0lbQBGPONEGmpmFV` (GoGoCash) |
| Site | `site_qQtG8` — [gogocash.gitbook.io/doc](https://gogocash.gitbook.io/doc/) |
| Space | `W1hAeEGPXD0ZWI9rIIBz` |

Code defaults: [`src/lib/gitbookSpace.ts`](../src/lib/gitbookSpace.ts).

## Why API > llms.txt

- `listPages` returns the full hierarchy + **stable `pageId`**
- Thai locale pages publish with path slug `undefined` (broken public URLs)
- Scraping `…/undefined.md` fails; **`getPageById` + `format=markdown` succeeds**
- Importer stores `gitbookPageId` for idempotent re-sync

## Import

```bash
GITBOOK_API_TOKEN=… DRY_RUN=1 npm run seed:learn-from-gitbook -w @gogocash/cms
GITBOOK_API_TOKEN=… PUBLISH=1 npm run seed:learn-from-gitbook -w @gogocash/cms
```

## MCP recipes used

1. `listOrganizationsForAuthenticatedUser` → org
2. `list_sites` / `get_site_structure` → space
3. `listPages` → tree
4. `getPageById` (`format=markdown`) → body
5. `searchSpaceContent` (`ภาษาไทย`) → locate broken locale pages
6. Change request #98 (draft) for slug hygiene — [open in GitBook](https://app.gitbook.com/o/XBOW0lbQBGPONEGmpmFV/s/W1hAeEGPXD0ZWI9rIIBz/~/changes/OLQmlAF2pozNg0BQEpu6/)

## Manual follow-up (GitBook UI)

API `update_page` did **not** rename `slug: undefined` → `th` (frontmatter ignored for slug). In the GitBook app, rename each Thai child page slug from `undefined` to `th` (or `th-XX`), then merge. Until then, Payload import still works via `pageId`.
