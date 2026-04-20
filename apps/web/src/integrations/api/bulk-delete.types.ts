export interface BulkDeleteDto {
  ids: string[]
}

export interface BulkDeleteItemResult {
  id: string
  success: boolean
  message?: string
}

export interface BulkDeleteResult {
  requested: number
  processed: number
  deleted: number
  failed: number
  results: BulkDeleteItemResult[]
}
