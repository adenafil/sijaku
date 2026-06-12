import { OPTIMIZATION_SETTINGS_FIELD_LABELS } from './optimization-settings-validation'

const OPTIMIZATION_OVERRIDES_PREFIX = 'optimizationAdvancedOverrides.'

function cleanupMessageClause(value: string) {
  return value.trim().replace(/[.]+$/, '')
}

function resolveFieldLabel(fieldKey: string) {
  return OPTIMIZATION_SETTINGS_FIELD_LABELS[fieldKey] ?? fieldKey
}

function formatValidationClause(clause: string) {
  const trimmedClause = cleanupMessageClause(clause)

  if (!trimmedClause.startsWith(OPTIMIZATION_OVERRIDES_PREFIX)) {
    return null
  }

  const lessThanMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must not be less than (.+)$/,
  )

  if (lessThanMatch) {
    const [, fieldKey, minValue] = lessThanMatch
    return `${resolveFieldLabel(fieldKey)} tidak boleh kurang dari ${minValue}`
  }

  const greaterThanMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must not be greater than (.+)$/,
  )

  if (greaterThanMatch) {
    const [, fieldKey, maxValue] = greaterThanMatch
    return `${resolveFieldLabel(fieldKey)} tidak boleh lebih dari ${maxValue}`
  }

  const integerMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must be an integer number$/,
  )

  if (integerMatch) {
    const [, fieldKey] = integerMatch
    return `${resolveFieldLabel(fieldKey)} harus berupa bilangan bulat`
  }

  const numberMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must be a number conforming to the specified constraints$/,
  )

  if (numberMatch) {
    const [, fieldKey] = numberMatch
    return `${resolveFieldLabel(fieldKey)} harus berupa angka yang valid`
  }

  const booleanMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must be a boolean value$/,
  )

  if (booleanMatch) {
    const [, fieldKey] = booleanMatch
    return `${resolveFieldLabel(fieldKey)} harus berupa true atau false`
  }

  const enumMatch = trimmedClause.match(
    /^optimizationAdvancedOverrides\.([A-Za-z0-9_]+) must be one of the following values: (.+)$/,
  )

  if (enumMatch) {
    const [, fieldKey, allowedValues] = enumMatch
    return `${resolveFieldLabel(fieldKey)} harus salah satu dari: ${allowedValues}`
  }

  return null
}

export function humanizeOptimizationSettingsErrorMessage(message: string) {
  const parts = message
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)

  if (parts.length === 0) {
    return message
  }

  let transformedCount = 0

  const formattedParts = parts.map((part) => {
    const formatted = formatValidationClause(part)

    if (formatted) {
      transformedCount += 1
      return formatted
    }

    return cleanupMessageClause(part)
  })

  if (transformedCount === 0) {
    return message
  }

  return `${formattedParts.join('; ')}.`
}
