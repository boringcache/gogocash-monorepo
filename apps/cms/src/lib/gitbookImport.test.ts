import { describe, expect, it } from 'vitest'

import {
  articleSlugFromPath,
  categorySlugFromPath,
  hubDescFromMarkdown,
  inferLocale,
  parseGitbookLlmsTxt,
  pathFromGitbookUrl,
  shouldSkipGitbookPath,
  slugifySegment,
} from './gitbookImport'

describe('gitbookImport', () => {
  it('slugifySegment > given spaced title > then kebab-cases', () => {
    expect(slugifySegment('Learn Center')).toBe('learn-center')
  })

  it('pathFromGitbookUrl > given .md url > then strips prefix and extension', () => {
    expect(
      pathFromGitbookUrl(
        'https://gogocash.gitbook.io/doc/learn-center/how-to-register.md',
      ),
    ).toBe('learn-center/how-to-register')
  })

  it('shouldSkipGitbookPath > given undefined stub > then skips', () => {
    expect(shouldSkipGitbookPath('learn-center/how-to-register/undefined')).toEqual({
      skip: true,
      reason: 'broken GitBook locale stub (undefined.md)',
    })
  })

  it('inferLocale > given ภาษาไทย title > then th', () => {
    expect(inferLocale('learn-center/how-to-register/undefined', 'ภาษาไทย')).toBe('th')
  })

  it('inferLocale > given english segment > then en', () => {
    expect(inferLocale('learn-center/how-to-register/english', 'English')).toBe('en')
  })

  it('articleSlugFromPath > given nested en path > then drops english segment', () => {
    expect(articleSlugFromPath('learn-center/how-to-register/english', 'en')).toBe(
      'learn-center-how-to-register',
    )
  })

  it('articleSlugFromPath > given th locale > then suffixes -th', () => {
    expect(articleSlugFromPath('learn-center/how-to-register', 'th')).toBe(
      'learn-center-how-to-register-th',
    )
  })

  it('categorySlugFromPath > given nested path > then first segment', () => {
    expect(categorySlugFromPath('promo-code/shopee-exclusive-coupon')).toBe('promo-code')
  })

  it('parseGitbookLlmsTxt > given sample index > then extracts entries and skips stubs', () => {
    const sample = `
# GoGoCash
- [About Us](https://gogocash.gitbook.io/doc/about-us.md)
- [How to register?](https://gogocash.gitbook.io/doc/learn-center/how-to-register.md)
- [ภาษาไทย](https://gogocash.gitbook.io/doc/learn-center/how-to-register/undefined.md)
- [English](https://gogocash.gitbook.io/doc/learn-center/how-to-register/english.md)
`
    const entries = parseGitbookLlmsTxt(sample)
    expect(entries).toHaveLength(4)
    expect(entries.filter((e) => e.skip)).toHaveLength(1)
    expect(entries.find((e) => e.path === 'about-us')?.categorySlug).toBe('about-us')
    expect(
      entries.find((e) => e.path === 'learn-center/how-to-register/english')?.articleSlug,
    ).toBe('learn-center-how-to-register')
  })

  it('hubDescFromMarkdown > given long body > then truncates', () => {
    const desc = hubDescFromMarkdown(`${'word '.repeat(80)}`, 40)
    expect(desc.length).toBeLessThanOrEqual(40)
    expect(desc.endsWith('…')).toBe(true)
  })
})
