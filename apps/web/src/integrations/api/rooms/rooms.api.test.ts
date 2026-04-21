import { describe, expect, it } from 'vitest'

import { ROOMS_EXPORT_ENDPOINT } from './rooms.api'

describe('rooms api contract', () => {
  it('uses the import-ready rooms export endpoint', () => {
    expect(ROOMS_EXPORT_ENDPOINT).toBe('/import/rooms/export')
  })
})
