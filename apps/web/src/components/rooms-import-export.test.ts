import { describe, expect, it } from 'vitest'

import {
  ROOM_REQUIRED_FIELDS,
  ROOMS_IMPORT_DIALOG_DESCRIPTION,
} from './rooms-import-export'

describe('rooms import/export copy', () => {
  it('lists the official room import contract fields', () => {
    expect(ROOM_REQUIRED_FIELDS).toEqual([
      {
        name: 'Code',
        description: 'Room code/identifier',
        example: 'CM-101',
      },
      {
        name: 'Name',
        description: 'Room name',
        example: 'Cendekia Merdeka 101',
      },
      {
        name: 'Type',
        description: 'Official values: theory or Lab Multimedia',
        example: 'Lab Multimedia',
      },
      {
        name: 'Capacity',
        description: 'Room capacity',
        example: '40',
      },
      {
        name: 'Location',
        description: 'Official values: A or B',
        example: 'B',
      },
    ])
  })

  it('explains that operational uploads stay in Excel format', () => {
    expect(ROOMS_IMPORT_DIALOG_DESCRIPTION).toContain('.xlsx or .xls')
    expect(ROOMS_IMPORT_DIALOG_DESCRIPTION).toContain(
      'Code, Name, Type, Capacity, and Location',
    )
  })
})
