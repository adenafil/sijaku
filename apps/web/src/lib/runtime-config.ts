const LOCAL_DEV_API_URL = 'http://localhost:3000'

export function getClientApiBaseUrl(): string {
  if (typeof process !== 'undefined' && process.env.VITE_API_URL) {
    return process.env.VITE_API_URL
  }

  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL
  }

  return LOCAL_DEV_API_URL
}

export function getClientWebSocketBaseUrl(): string {
  if (typeof process !== 'undefined' && process.env.VITE_WS_URL) {
    return process.env.VITE_WS_URL
  }

  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL
  }

  if (typeof window !== 'undefined') {
    return window.location.origin
  }

  return getClientApiBaseUrl()
}
