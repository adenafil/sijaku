// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import {
  buildTimetableQrFilename,
  downloadQrCanvas,
  TIMETABLE_QR_DISPLAY_STYLE,
} from './timetable-share-qr'

describe('timetable share QR helpers', () => {
  it('keeps the high-resolution canvas constrained by its container', () => {
    expect(TIMETABLE_QR_DISPLAY_STYLE).toEqual({
      display: 'block',
      width: '100%',
      height: 'auto',
    })
  })

  it('builds a safe PNG name from the public PDF filename', () => {
    expect(buildTimetableQrFilename('timetable-classes-2026-07-25.pdf')).toBe(
      'qr-timetable-classes-2026-07-25.png',
    )
  })

  it('downloads the rendered canvas as a PNG', () => {
    const click = vi.fn()
    const createElement = vi
      .spyOn(document, 'createElement')
      .mockImplementation((tagName: string) => {
        if (tagName === 'a') {
          return {
            click,
            href: '',
            download: '',
          } as unknown as HTMLAnchorElement
        }
        return document.createElement(tagName)
      })
    const canvas = {
      toDataURL: vi.fn().mockReturnValue('data:image/png;base64,qr'),
    } as unknown as HTMLCanvasElement

    downloadQrCanvas(canvas, 'qr-timetable.png')

    const anchor = createElement.mock.results[0]?.value as HTMLAnchorElement
    expect(anchor.href).toBe('data:image/png;base64,qr')
    expect(anchor.download).toBe('qr-timetable.png')
    expect(click).toHaveBeenCalledOnce()
    createElement.mockRestore()
  })
})
