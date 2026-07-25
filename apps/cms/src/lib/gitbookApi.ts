import {
  resolveGitbookApiBase,
  resolveGitbookSpaceId,
} from './gitbookSpace'

export type GitbookApiPageNode = {
  id: string
  title: string
  path?: string
  slug?: string
  description?: string
  type?: string
  kind?: string
  pages?: GitbookApiPageNode[]
  createdAt?: string
  updatedAt?: string
}

export type GitbookMarkdownPage = {
  id: string
  title: string
  path: string
  markdown: string
  description?: string
  updatedAt?: string
}

function authHeaders(): HeadersInit {
  const token = process.env.GITBOOK_API_TOKEN?.trim()
  if (!token) {
    throw new Error(
      'GITBOOK_API_TOKEN is required for GitBook API import (GitBook → Integrations → API).',
    )
  }
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  }
}

export async function listGitbookSpacePages(
  spaceId = resolveGitbookSpaceId(),
): Promise<GitbookApiPageNode[]> {
  const base = resolveGitbookApiBase()
  const url = `${base}/spaces/${spaceId}/content/pages?metadata=false`
  const res = await fetch(url, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error(`GitBook listPages failed: ${res.status} ${await res.text()}`)
  }
  const json = (await res.json()) as { pages?: GitbookApiPageNode[] }
  return Array.isArray(json.pages) ? json.pages : []
}

export async function fetchGitbookPageMarkdown(
  pageId: string,
  spaceId = resolveGitbookSpaceId(),
): Promise<GitbookMarkdownPage> {
  const base = resolveGitbookApiBase()
  const url = `${base}/spaces/${spaceId}/content/page/${pageId}?format=markdown&metadata=false`
  const res = await fetch(url, { headers: authHeaders() })
  if (!res.ok) {
    throw new Error(
      `GitBook getPageById(${pageId}) failed: ${res.status} ${await res.text()}`,
    )
  }
  const json = (await res.json()) as {
    id?: string
    title?: string
    path?: string
    markdown?: string
    description?: string
    updatedAt?: string
  }
  const markdown = String(json.markdown ?? '').trim()
  if (!markdown) {
    throw new Error(`GitBook page ${pageId} returned empty markdown`)
  }
  return {
    id: String(json.id ?? pageId),
    title: String(json.title ?? '').trim() || 'Untitled',
    path: String(json.path ?? '').trim(),
    markdown,
    description: json.description ? String(json.description) : undefined,
    updatedAt: json.updatedAt,
  }
}
