import { afterEach, describe, expect, it, vi } from 'vitest'

import { downloadOptimizationTimetablePdf } from './optimization-download'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('downloadOptimizationTimetablePdf', () => {
  it('downloads the PDF directly from the public API with the session cookie', async () => {
    const pdf = new Blob(['pdf'], { type: 'application/pdf' })
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(pdf, {
        headers: {
          'Content-Disposition': 'attachment; filename="schedule.pdf"',
          'Content-Type': 'application/pdf',
        },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await downloadOptimizationTimetablePdf({
      id: 'optimization-1',
      variant: 'plain',
      basis: 'lecturer',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/optimization/optimization-1/timetable/pdf?variant=plain&basis=lecturer',
      { credentials: 'include' },
    )
    expect(result.filename).toBe('schedule.pdf')
    expect(result.blob.type).toBe('application/pdf')
  })

  it('surfaces an API error without buffering it through a server function', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          { message: 'Optimization is not completed yet' },
          { status: 409 },
        ),
      ),
    )

    await expect(
      downloadOptimizationTimetablePdf({ id: 'optimization-1' }),
    ).rejects.toThrow('Optimization is not completed yet')
  })
})
