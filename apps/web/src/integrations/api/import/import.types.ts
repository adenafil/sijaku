export type ImportRowData = Record<string, unknown>;

export interface ImportIssue {
  row: number;
  type: 'failed' | 'skipped';
  message: string;
  data?: ImportRowData;
}

export interface ImportResult {
  success: boolean;
  stats: Omit<ImportStats, 'errors'>;
  errors?: ImportIssue[];
}

export interface ImportStats {
  totalRows: number;
  imported: number;
  updated: number;
  failed: number;
  skipped: number;
  errors: ImportIssue[];
}

export interface ImportCoursesOptions {
  overwrite?: boolean;
}

export interface ImportLecturersOptions {
  overwrite?: boolean;
}

export interface ImportRoomsOptions {
  overwrite?: boolean;
}
