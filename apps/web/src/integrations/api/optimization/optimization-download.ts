import { getClientApiBaseUrl } from '@/lib/runtime-config'

export interface TimetablePdfDownload {
  blob: Blob
  filename: string
}

function parseFilename(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return utf8Match[1]
    }
  }

  return contentDisposition.match(/filename="?([^";]+)"?/i)?.[1] ?? null
}

export async function downloadOptimizationTimetablePdf({
  id,
  variant = 'color',
  basis = 'class',
}: {
  id: string
  variant?: 'color' | 'plain'
  basis?: 'class' | 'lecturer' | 'summary'
}): Promise<TimetablePdfDownload> {
  const query = new URLSearchParams({ variant, basis })
  const response = await fetch(
    `${getClientApiBaseUrl()}/optimization/${id}/timetable/pdf?${query}`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string
    } | null
    throw new Error(payload?.message || 'Failed to export timetable PDF')
  }

  return {
    blob: await response.blob(),
    filename: parseFilename(response.headers.get('content-disposition')) ||
      `timetable-${id}.pdf`,
  }
}
