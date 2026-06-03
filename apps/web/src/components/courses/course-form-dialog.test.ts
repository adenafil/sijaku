import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = readFileSync(resolve(import.meta.dirname, 'course-form-dialog.tsx'), 'utf8')

describe('course form dialog room terminology', () => {
  it('uses rooms terminology in the user-facing section copy', () => {
    expect(source).toContain('<Label htmlFor="rooms">Rooms</Label>')
    expect(source).toContain('Search rooms by code or name')
    expect(source).toContain(
      'Select one or more rooms allowed for this course.',
    )
    expect(source).not.toContain('Preferred Rooms')
  })

  it('keeps the legacy preferredRooms fallback for course responses', () => {
    expect(source).toContain('course?.rooms ?? course?.preferredRooms ?? []')
    expect(source).toContain('course.rooms ?? course.preferredRooms ?? []')
    expect(source).toContain('currentCourse?.rooms ?? currentCourse?.preferredRooms ?? []')
  })

  it('filters visible rooms by participant capacity and lab requirement', () => {
    expect(source).toContain('room.capacity < peserta')
    expect(source).toContain("room.type !== RoomType.LAB_MULTIMEDIA")
    expect(source).toContain('Visible rooms are filtered by the current student count and lab requirement.')
    expect(source).toContain('No rooms match the current student count and lab requirement')
  })

  it('keeps selected invalid rooms visible with a warning state', () => {
    expect(source).toContain('selected room')
    expect(source).toContain('no longer eligible for the current student count or lab requirement')
    expect(source).toContain('Capacity {room.capacity}')
  })
})
