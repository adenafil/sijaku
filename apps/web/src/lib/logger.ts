type LogArgs = unknown[]

const isDevelopment = import.meta.env?.DEV ?? process.env.NODE_ENV !== 'production'

export const logger = {
  debug(...args: LogArgs): void {
    if (isDevelopment) {
      console.debug(...args)
    }
  },
  error(...args: LogArgs): void {
    console.error(...args)
  },
}
