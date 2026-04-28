export interface Base64DownloadPayload {
  data: string
  contentType: string
  filename: string
}

export function base64ToBlob(data: string, contentType: string): Blob {
  const byteCharacters = atob(data)
  const byteNumbers = new Array<number>(byteCharacters.length)

  for (let index = 0; index < byteCharacters.length; index++) {
    byteNumbers[index] = byteCharacters.charCodeAt(index)
  }

  return new Blob([new Uint8Array(byteNumbers)], { type: contentType })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  window.URL.revokeObjectURL(url)
  document.body.removeChild(anchor)
}

/**
 * Converts a serialized server-function download payload into a browser file
 * download. Callers remain responsible for user feedback and filename choice.
 */
export function downloadBase64File(payload: Base64DownloadPayload): void {
  downloadBlob(base64ToBlob(payload.data, payload.contentType), payload.filename)
}
