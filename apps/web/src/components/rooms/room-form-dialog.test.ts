import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(import.meta.dirname, 'room-form-dialog.tsx'), 'utf8')

describe('room form dialog location contract', () => {
  it('renders a dedicated location select with campus A/B options', () => {
    expect(source).toContain('<Label>Room Location</Label>')
    expect(source).toContain('<SelectItem value={RoomLocation.A}>Kampus A</SelectItem>')
    expect(source).toContain('<SelectItem value={RoomLocation.B}>Kampus B</SelectItem>')
  })
})
