export const TIMETABLE_QR_DISPLAY_STYLE = {
  display: 'block',
  width: '100%',
  height: 'auto',
} as const

export function buildTimetableQrFilename(pdfFilename: string): string {
  const baseName = pdfFilename.replace(/\.pdf$/i, '')
  return `qr-${baseName}.png`
}

export function downloadQrCanvas(
  canvas: HTMLCanvasElement,
  filename: string,
): void {
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = filename
  link.click()
}
