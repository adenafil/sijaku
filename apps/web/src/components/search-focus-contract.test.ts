import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const componentsDir = resolve(import.meta.dirname)

const pages = [
  { name: 'courses', source: readFileSync(resolve(componentsDir, 'courses.tsx'), 'utf8') },
  { name: 'lecturers', source: readFileSync(resolve(componentsDir, 'lecturers.tsx'), 'utf8') },
  { name: 'rooms', source: readFileSync(resolve(componentsDir, 'rooms.tsx'), 'utf8') },
]

describe('search focus contract', () => {
  it.each(pages)('keeps the $name search input enabled during list fetches', ({ source }) => {
    expect(source).not.toContain('disabled={isPending}')
  })

  it.each(pages)('separates initial loading from background updates in $name', ({ source }) => {
    expect(source).toContain('const isInitialLoading = isPending && !response')
    expect(source).toContain('const isUpdatingList = isFetching && !isInitialLoading')
    expect(source).toContain('{isInitialLoading ? (')
    expect(source).toContain('<TableSkeleton')
  })

  it.each(pages)('shows a non-blocking busy indicator in the $name search field', ({ source }) => {
    expect(source).toContain('const isSearchBusy = isSearchSettling || isUpdatingList')
    expect(source).toContain('{isSearchBusy ? (')
    expect(source).toContain('<Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />')
  })
})
