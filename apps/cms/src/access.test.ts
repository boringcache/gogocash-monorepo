import { describe, expect, it } from 'vitest'

import { anyone, authenticated } from './access'

describe('access', () => {
  it('anyone > always allows', () => {
    expect(anyone({ req: { user: null } } as never)).toBe(true)
  })

  it('authenticated > given user > then true', () => {
    expect(authenticated({ req: { user: { id: '1' } } } as never)).toBe(true)
  })

  it('authenticated > given no user > then false', () => {
    expect(authenticated({ req: { user: null } } as never)).toBe(false)
  })
})
