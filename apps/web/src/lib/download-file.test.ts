// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'

import { base64ToBlob, downloadBase64File } from './download-file'

describe('download-file helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('converts base64 content into a typed Blob', async () => {
    const blob = base64ToBlob('SGVsbG8=', 'text/plain')

    expect(blob.type).toBe('text/plain')
    await expect(readBlobText(blob)).resolves.toBe('Hello')
  })

  it('creates, clicks, and cleans up an anchor for downloads', () => {
    const createObjectURL = vi.fn(() => 'blob:test-url')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(window.URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    })
    Object.defineProperty(window.URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURL,
    })
    const appendChild = vi.spyOn(document.body, 'appendChild')
    const removeChild = vi.spyOn(document.body, 'removeChild')
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)

    downloadBase64File({
      data: 'SGVsbG8=',
      contentType: 'text/plain',
      filename: 'hello.txt',
    })

    const anchor = appendChild.mock.calls[0]?.[0] as HTMLAnchorElement
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
    expect(anchor.download).toBe('hello.txt')
    expect(anchor.href).toBe('blob:test-url')
    expect(click).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url')
    expect(removeChild).toHaveBeenCalledWith(anchor)
  })
})

function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}
