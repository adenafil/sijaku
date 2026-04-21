import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = readFileSync(resolve(import.meta.dirname, 'course-form-dialog.tsx'), 'utf8')

describe('course form dialog room terminology', () => {
  it('uses rooms terminology in the user-facing section copy', () => {
    expect(source).toContain('<Label htmlFor="rooms">Rooms</Label>')
    expect(source).toContain('Search rooms by code or name')
    expect(source).toContain(
      'Select one or more rooms allowed for this course. Selection order sets assignment priority.',
    )
    expect(source).not.toContain('Preferred Rooms')
  })

  it('keeps the legacy preferredRooms fallback for course responses', () => {
    expect(source).toContain('course?.rooms ?? course?.preferredRooms ?? []')
    expect(source).toContain('course.rooms ?? course.preferredRooms ?? []')
    expect(source).toContain('currentCourse?.rooms ?? currentCourse?.preferredRooms ?? []')
  })
})
