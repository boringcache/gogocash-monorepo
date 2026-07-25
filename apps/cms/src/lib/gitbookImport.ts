/**
 * Pure helpers for importing https://gogocash.gitbook.io/doc into Learn CMS.
 */

export type GitbookLocale = 'en' | 'th'

export type ParsedGitbookEntry = {
  title: string
  url: string
  /** Path after /doc/ without .md */
  path: string
  /** Top-level section slug (first path segment) */
  categorySlug: string
  /** Public article slug (path with / → -) */
  articleSlug: string
  locale: GitbookLocale
  /** Skip broken GitBook locale stubs */
  skip: boolean
  skipReason?: string
}

const GITBOOK_DOC_PREFIX = 'https://gogocash.gitbook.io/doc/'

export function slugifySegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function pathFromGitbookUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed.startsWith(GITBOOK_DOC_PREFIX)) {
    throw new Error(`Unexpected GitBook URL: ${url}`)
  }
  const rest = trimmed.slice(GITBOOK_DOC_PREFIX.length)
  return rest.endsWith('.md') ? rest.slice(0, -3) : rest
}

export function inferLocale(path: string, title: string): GitbookLocale {
  const last = path.split('/').pop() ?? ''
  if (last === 'english' || last === 'en') return 'en'
  if (last === 'undefined' || title.trim() === 'ภาษาไทย') return 'th'
  // Thai titles / paths with Thai script → th; default en
  if (/[\u0E00-\u0E7F]/.test(title) || /[\u0E00-\u0E7F]/.test(path)) return 'th'
  return 'en'
}

export function shouldSkipGitbookPath(path: string): { skip: boolean; reason?: string } {
  if (!path) return { skip: true, reason: 'empty path' }
  if (path.endsWith('/undefined') || path === 'undefined') {
    return { skip: true, reason: 'broken GitBook locale stub (undefined.md)' }
  }
  return { skip: false }
}

export function articleSlugFromPath(path: string, locale: GitbookLocale): string {
  const segments = path.split('/').filter(Boolean)
  // Drop trailing english locale segment from slug; keep th content distinct
  const cleaned =
    locale === 'en' && (segments.at(-1) === 'english' || segments.at(-1) === 'en')
      ? segments.slice(0, -1)
      : segments
  const base = cleaned.map(slugifySegment).filter(Boolean).join('-')
  if (locale === 'th' && !base.endsWith('-th')) return `${base}-th`
  return base || 'untitled'
}

export function categorySlugFromPath(path: string): string {
  const first = path.split('/').filter(Boolean)[0]
  return slugifySegment(first || 'uncategorized') || 'uncategorized'
}

export function categoryTitleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/**
 * Parse GitBook llms.txt link lines:
 * `- [Title](https://gogocash.gitbook.io/doc/....md)`
 */
export function parseGitbookLlmsTxt(text: string): ParsedGitbookEntry[] {
  const entries: ParsedGitbookEntry[] = []
  const linkRe = /^\s*-\s+\[([^\]]+)\]\((https:\/\/gogocash\.gitbook\.io\/doc\/[^)\s]+\.md)\)/gm
  let match: RegExpExecArray | null
  while ((match = linkRe.exec(text)) !== null) {
    const title = match[1].trim()
    const url = match[2].trim()
    let path: string
    try {
      path = pathFromGitbookUrl(url)
    } catch {
      continue
    }
    const skipInfo = shouldSkipGitbookPath(path)
    const locale = inferLocale(path, title)
    const categorySlug = categorySlugFromPath(path)
    const articleSlug = articleSlugFromPath(path, locale)
    entries.push({
      title,
      url,
      path,
      categorySlug,
      articleSlug,
      locale,
      skip: skipInfo.skip,
      skipReason: skipInfo.reason,
    })
  }
  return entries
}

/** Strip leading H1 that duplicates the title; keep remaining markdown. */
export function normalizeGitbookMarkdown(markdown: string, title: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  if (lines[0]?.startsWith('# ')) {
    const h1 = lines[0].slice(2).trim()
    if (!title || h1.toLowerCase() === title.toLowerCase() || h1.length > 0) {
      lines.shift()
      while (lines[0] === '') lines.shift()
    }
  }
  return lines.join('\n').trim()
}

export function hubDescFromMarkdown(markdown: string, max = 180): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/[#>*_`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= max) return plain
  return `${plain.slice(0, max - 1).trimEnd()}…`
}
