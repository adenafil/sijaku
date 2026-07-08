import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RoomLocation, RoomType } from '@/integrations/api/rooms/rooms.types'
import { validateRoomFormData } from './room-form-dialog'

const source = readFileSync(resolve(import.meta.dirname, 'room-form-dialog.tsx'), 'utf8')

describe('room form validation', () => {
  it('blocks empty code and name with friendly messages', () => {
    const validation = validateRoomFormData({
      code: '',
      name: '   ',
      location: RoomLocation.B,
      type: RoomType.THEORY,
      capacity: 40,
    })

    expect(validation.issues).toEqual([
      'Room code is required.',
      'Room name is required.',
    ])
  })

  it('blocks invalid capacity with a friendly message', () => {
    const validation = validateRoomFormData({
      code: 'CM-101',
      name: 'Cendekia Merdeka 101',
      location: RoomLocation.B,
      type: RoomType.THEORY,
      capacity: 0,
    })

    expect(validation.issues).toEqual(['Capacity must be at least 1.'])
  })
})

describe('room form dialog location contract', () => {
  it('renders a dedicated location select with campus A/B options', () => {
    expect(source).toContain('<Label>Room Location</Label>')
    expect(source).toContain('<SelectItem value={RoomLocation.A}>Kampus A</SelectItem>')
    expect(source).toContain('<SelectItem value={RoomLocation.B}>Kampus B</SelectItem>')
  })
})
