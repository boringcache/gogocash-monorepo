/**
 * GoGoCash GitBook coordinates (from GitBook MCP / org API).
 * Site: https://gogocash.gitbook.io/doc/
 */
const GITBOOK_SPACE_ID = 'W1hAeEGPXD0ZWI9rIIBz'
const GITBOOK_API_BASE = 'https://api.gitbook.com/v1'

export const GITBOOK_SITE_URL = 'https://gogocash.gitbook.io/doc'

/** Prefer env overrides for forks / alternate spaces. */
export function resolveGitbookSpaceId(): string {
  return process.env.GITBOOK_SPACE_ID?.trim() || GITBOOK_SPACE_ID
}

export function resolveGitbookApiBase(): string {
  return (process.env.GITBOOK_API_BASE?.trim() || GITBOOK_API_BASE).replace(/\/$/, '')
}
