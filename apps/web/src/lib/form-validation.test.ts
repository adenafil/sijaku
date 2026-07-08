import { describe, expect, it } from 'vitest'

import { formatFormErrorMessage } from './form-validation'

describe('formatFormErrorMessage', () => {
  it('formats serialized validation issues with field labels', () => {
    const message = JSON.stringify([
      {
        code: 'too_small',
        path: ['data', 'code'],
        message: 'String must contain at least 1 character(s)',
      },
      {
        code: 'too_small',
        path: ['data', 'capacity'],
        message: 'Number must be greater than or equal to 1',
      },
    ])

    expect(
      formatFormErrorMessage(new Error(message), 'Failed to save room', {
        code: 'Room code',
        capacity: 'Capacity',
      }),
    ).toBe('Room code: String must contain at least 1 character(s). Capacity: Number must be greater than or equal to 1.')
  })

  it('hides unrecognized serialized validation payloads behind the fallback', () => {
    expect(
      formatFormErrorMessage(
        new Error('{"code":"invalid_type","path":["data","missing"]}'),
        'Failed to save lecturer',
      ),
    ).toBe('Failed to save lecturer')
  })
})
