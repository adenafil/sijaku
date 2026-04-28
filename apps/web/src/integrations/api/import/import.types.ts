export type ImportRowData = Record<string, unknown>;

export interface ImportResult {
  success: boolean;
  imported: number;
  failed: number;
  skipped: number;
  errors: string[];
  details: Array<{
    row: number;
    status: 'success' | 'error' | 'skipped';
    message?: string;
    data?: ImportRowData;
  }>;
}

export interface ImportStats {
  totalRows: number;
  imported: number;
  updated: number;
  failed: number;
  skipped: number;
  errors: Array<{
    row: number;
    message: string;
    data?: ImportRowData;
  }>;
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
