import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const apiDir = resolve(import.meta.dirname)

const hooks = [
  {
    name: 'courses',
    source: readFileSync(resolve(apiDir, 'courses/courses.hooks.ts'), 'utf8'),
  },
  {
    name: 'lecturers',
    source: readFileSync(resolve(apiDir, 'lecturers/lecturers.hooks.ts'), 'utf8'),
  },
  {
    name: 'rooms',
    source: readFileSync(resolve(apiDir, 'rooms/rooms.hooks.ts'), 'utf8'),
  },
]

describe('query placeholder data contract', () => {
  it.each(hooks)('keeps previous $name list data while a new query key fetches', ({ source }) => {
    expect(source).toContain('placeholderData: (previousData) => previousData')
  })
})
