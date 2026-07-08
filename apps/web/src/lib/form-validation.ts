export interface FormValidationResult {
  issues: string[]
}

export interface RequiredFieldCheck {
  value: unknown
  message: string
}

export function validateRequiredFields(fields: RequiredFieldCheck[]): FormValidationResult {
  return {
    issues: fields
      .filter((field) => typeof field.value !== 'string' || field.value.trim().length === 0)
      .map((field) => field.message),
  }
}

export function isEnumValue<T extends Record<string, string>>(enumObject: T, value: unknown): value is T[keyof T] {
  return typeof value === 'string' && Object.values(enumObject).includes(value)
}

interface SerializedValidationIssue {
  path?: unknown
  message?: unknown
}

function parseSerializedIssues(message: string): SerializedValidationIssue[] {
  try {
    const parsed = JSON.parse(message)
    if (Array.isArray(parsed)) return parsed

    if (parsed && typeof parsed === 'object') {
      const { issues } = parsed as { issues?: unknown }
      if (Array.isArray(issues)) return issues
    }
  } catch {
    return []
  }

  return []
}

function getIssueField(issue: SerializedValidationIssue): string | null {
  if (!Array.isArray(issue.path)) return null

  const field = issue.path
    .filter((item): item is string => typeof item === 'string')
    .filter((item) => item !== 'data')
    .at(-1)

  return field ?? null
}

function formatIssue(issue: SerializedValidationIssue, fieldLabels: Record<string, string>) {
  const field = getIssueField(issue)
  const label = field ? fieldLabels[field] : undefined
  const message = typeof issue.message === 'string' ? issue.message.trim() : ''

  if (label && message) {
    return `${label}: ${message.replace(/[.]+$/, '')}.`
  }

  if (label) {
    return `${label} is invalid.`
  }

  return message || null
}

export function formatFormErrorMessage(
  error: unknown,
  fallbackMessage: string,
  fieldLabels: Record<string, string> = {},
): string {
  if (!(error instanceof Error)) {
    return fallbackMessage
  }

  const message = error.message.trim()
  if (!message) {
    return fallbackMessage
  }

  const issues = parseSerializedIssues(message)
  if (issues.length > 0) {
    const formatted = issues
      .map((issue) => formatIssue(issue, fieldLabels))
      .filter((issue): issue is string => !!issue)

    if (formatted.length > 0) {
      return formatted.join(' ')
    }
  }

  if (message.includes('[{') || message.includes('"code"') || message.includes('"path"')) {
    return fallbackMessage
  }

  return message
}
