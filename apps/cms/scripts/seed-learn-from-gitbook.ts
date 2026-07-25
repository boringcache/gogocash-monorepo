/**
 * Import https://gogocash.gitbook.io/doc into Payload learn-* collections.
 *
 * Usage (from apps/cms or workspace root):
 *   npm run seed:learn-from-gitbook -w @gogocash/cms
 *
 * Env:
 *   DATABASE_URI / DATABASE_URL  — dedicated Learn Mongo
 *   PAYLOAD_SECRET               — required by Payload
 *   GITBOOK_LLMS_URL             — override (default GitBook llms.txt)
 *   DRY_RUN=1                    — parse + fetch counts only, no writes
 *   PUBLISH=1                    — set _status published (default draft)
 */

import 'dotenv/config'

import { getPayload } from 'payload'

import config from '../src/payload.config'
import {
  categoryTitleFromSlug,
  hubDescFromMarkdown,
  normalizeGitbookMarkdown,
  parseGitbookLlmsTxt,
  type ParsedGitbookEntry,
} from '../src/lib/gitbookImport'

const DEFAULT_LLMS = 'https://gogocash.gitbook.io/doc/llms.txt'

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { Accept: 'text/plain, text/markdown, */*' },
  })
  if (!res.ok) {
    throw new Error(`Fetch failed ${res.status} for ${url}`)
  }
  return res.text()
}

async function upsertCategory(
  payload: Awaited<ReturnType<typeof getPayload>>,
  slug: string,
  order: number,
) {
  const existing = await payload.find({
    collection: 'learn-categories',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  })
  const title = categoryTitleFromSlug(slug)
  if (existing.docs[0]) {
    return String(existing.docs[0].id)
  }
  const created = await payload.create({
    collection: 'learn-categories',
    data: { slug, title, order, description: `Imported from GitBook · ${title}` },
    overrideAccess: true,
  })
  return String(created.id)
}

async function upsertArticle(
  payload: Awaited<ReturnType<typeof getPayload>>,
  entry: ParsedGitbookEntry,
  categoryId: string,
  markdown: string,
  order: number,
  publish: boolean,
) {
  const body = normalizeGitbookMarkdown(markdown, entry.title)
  const hubDesc = hubDescFromMarkdown(body)
  const data = {
    title: entry.title,
    slug: entry.articleSlug,
    metaTitle: entry.title,
    metaDescription: hubDesc,
    hubDesc,
    content: body || entry.title,
    category: categoryId,
    locale: entry.locale,
    order,
    featured: false,
    gitbookPath: entry.path,
    ...(publish ? { _status: 'published' as const } : { _status: 'draft' as const }),
  }

  const existing = await payload.find({
    collection: 'learn-articles',
    where: { slug: { equals: entry.articleSlug } },
    limit: 1,
    overrideAccess: true,
    draft: true,
  })

  if (existing.docs[0]) {
    await payload.update({
      collection: 'learn-articles',
      id: existing.docs[0].id,
      data,
      overrideAccess: true,
      draft: !publish,
    })
    return 'updated' as const
  }

  await payload.create({
    collection: 'learn-articles',
    data,
    overrideAccess: true,
    draft: !publish,
  })
  return 'created' as const
}

async function main() {
  const llmsUrl = process.env.GITBOOK_LLMS_URL || DEFAULT_LLMS
  const dryRun = process.env.DRY_RUN === '1'
  const publish = process.env.PUBLISH === '1'

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error('PAYLOAD_SECRET is required')
  }
  if (!process.env.DATABASE_URI && !process.env.DATABASE_URL) {
    throw new Error('DATABASE_URI (or DATABASE_URL) is required')
  }

  console.log(`Fetching ${llmsUrl}`)
  const llms = await fetchText(llmsUrl)
  const entries = parseGitbookLlmsTxt(llms)
  const actionable = entries.filter((e) => !e.skip)
  const skipped = entries.filter((e) => e.skip)

  console.log(
    `Parsed ${entries.length} links · import ${actionable.length} · skip ${skipped.length}`,
  )
  for (const s of skipped.slice(0, 10)) {
    console.log(`  skip ${s.path}: ${s.skipReason}`)
  }

  const categoryOrder = new Map<string, number>()
  for (const e of actionable) {
    if (!categoryOrder.has(e.categorySlug)) {
      categoryOrder.set(e.categorySlug, categoryOrder.size)
    }
  }

  if (dryRun) {
    console.log('DRY_RUN=1 — categories:', [...categoryOrder.keys()].join(', '))
    console.log('Sample slugs:', actionable.slice(0, 5).map((e) => e.articleSlug).join(', '))
    return
  }

  const payload = await getPayload({ config })
  const categoryIds = new Map<string, string>()

  for (const [slug, order] of categoryOrder) {
    const id = await upsertCategory(payload, slug, order)
    categoryIds.set(slug, id)
    console.log(`category ${slug} → ${id}`)
  }

  let created = 0
  let updated = 0
  let failed = 0

  for (let i = 0; i < actionable.length; i++) {
    const entry = actionable[i]
    const categoryId = categoryIds.get(entry.categorySlug)
    if (categoryId == null) {
      failed++
      continue
    }
    try {
      const markdown = await fetchText(entry.url)
      const result = await upsertArticle(
        payload,
        entry,
        categoryId,
        markdown,
        i,
        publish,
      )
      if (result === 'created') created++
      else updated++
      console.log(`${result} ${entry.articleSlug} (${entry.locale})`)
    } catch (err) {
      failed++
      console.error(`fail ${entry.articleSlug}:`, err)
    }
  }

  console.log(`Done. created=${created} updated=${updated} failed=${failed} publish=${publish}`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
