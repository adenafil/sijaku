import { useState, useRef, useCallback, useId } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  X,
  AlertCircle,
  CheckCircle,
  CircleX,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type {
  ImportIssue,
  ImportResult,
} from '@/integrations/api/import/import.types';

const EXCEL_FILE_EXTENSION = /\.(xlsx|xls)$/i;

function isSupportedExcelFile(file: File) {
  return EXCEL_FILE_EXTENSION.test(file.name);
}

export interface RequiredField {
  name: string;
  description?: string;
  example?: string;
}

export interface ExampleDownload {
  href: string;
  filename: string;
  description?: string;
}

export interface ExcelImportDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  requiredFields: RequiredField[];
  sheetName: string;
  onImport: (file: File, overwrite: boolean) => Promise<ImportResult>;
  onDownloadTemplate: () => void;
  exampleDownload?: ExampleDownload;
  previewData?: Record<string, string | number | boolean>[];
  isLoading?: boolean;
}

function formatIssueValue(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

function ImportIssueList({
  issues,
  totalIssues,
}: {
  issues: ImportIssue[];
  totalIssues: number;
}) {
  if (issues.length === 0) {
    return null;
  }

  const hiddenIssueCount = Math.max(totalIssues - issues.length, 0);

  return (
    <section className="space-y-3" aria-labelledby="import-issues-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h4 id="import-issues-heading" className="text-sm font-semibold">
            Rows requiring attention
          </h4>
          <p className="text-xs text-muted-foreground">
            Review the Excel row number and reason before importing again.
          </p>
        </div>
        <Badge variant="secondary">{issues.length} shown</Badge>
      </div>

      <div className="max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-1">
        {issues.map((issue, index) => (
          <article
            key={`${issue.row}-${issue.type}-${index}`}
            className="rounded-lg border border-border/70 bg-background p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Excel row {issue.row}</p>
                <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">
                  {issue.message}
                </p>
              </div>
              <Badge
                variant={issue.type === 'failed' ? 'destructive' : 'outline'}
                className="shrink-0 capitalize"
              >
                {issue.type}
              </Badge>
            </div>

            {issue.data && Object.keys(issue.data).length > 0 ? (
              <details className="mt-3 border-t pt-3 text-xs">
                <summary className="cursor-pointer font-medium text-foreground">
                  View row data
                </summary>
                <dl className="mt-2 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  {Object.entries(issue.data).map(([key, value]) => (
                    <div key={key} className="min-w-0">
                      <dt className="font-medium text-muted-foreground">
                        {key}
                      </dt>
                      <dd className="break-words text-foreground">
                        {formatIssueValue(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ) : null}
          </article>
        ))}
      </div>

      {hiddenIssueCount > 0 ? (
        <p className="text-xs text-muted-foreground" role="note">
          Showing the first {issues.length} issues. {hiddenIssueCount}{' '}
          additional rows were not included in the server response.
        </p>
      ) : null}
    </section>
  );
}

function ImportResultView({ result }: { result: ImportResult }) {
  const { stats } = result;
  const issues = result.errors ?? [];
  const totalIssues = stats.failed + stats.skipped;
  const hasFailures = stats.failed > 0;
  const hasSkippedRows = stats.skipped > 0;
  const statusTitle = hasFailures
    ? 'Import completed with errors'
    : hasSkippedRows
      ? 'Import completed with skipped rows'
      : 'Import completed successfully';
  const StatusIcon = hasFailures
    ? CircleX
    : hasSkippedRows
      ? TriangleAlert
      : CheckCircle;
  const statusClasses = hasFailures
    ? 'border-destructive/30 bg-destructive/5 text-destructive'
    : hasSkippedRows
      ? 'border-chart-4/30 bg-chart-4/5 text-chart-4'
      : 'border-chart-2/30 bg-chart-2/5 text-chart-2';
  const statItems = [
    ['Total rows', stats.totalRows],
    ['Imported', stats.imported],
    ['Updated', stats.updated],
    ['Failed', stats.failed],
    ['Skipped', stats.skipped],
  ] as const;

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-4 ${statusClasses}`} role="status">
        <div className="flex items-start gap-3">
          <StatusIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-foreground">{statusTitle}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {hasFailures
                ? 'Some rows could not be imported. Correct the listed data and try again.'
                : hasSkippedRows
                  ? 'Existing rows were left unchanged. Enable overwrite to update them.'
                  : 'All rows were processed without errors.'}
            </p>
          </div>
        </div>
      </div>

      <section aria-labelledby="import-summary-heading">
        <h4 id="import-summary-heading" className="mb-3 text-sm font-semibold">
          Import summary
        </h4>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {statItems.map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <ImportIssueList issues={issues} totalIssues={totalIssues} />
    </div>
  );
}

export function ExcelImportDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  requiredFields,
  sheetName,
  onImport,
  onDownloadTemplate,
  exampleDownload,
  previewData,
  isLoading = false,
}: ExcelImportDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  const selectFile = useCallback((file: File) => {
    if (!isSupportedExcelFile(file)) {
      setSelectedFile(null);
      setFileError('Choose an Excel file with an .xlsx or .xls extension.');
      return;
    }

    setSelectedFile(file);
    setFileError(null);
    setImportResult(null);
    setRequestError(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        selectFile(files[0]);
      }
    },
    [selectFile],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        selectFile(files[0]);
      }
    },
    [selectFile],
  );

  const handleImport = useCallback(async () => {
    if (!selectedFile) {
      return;
    }

    setRequestError(null);

    try {
      const result = await onImport(selectedFile, overwriteExisting);
      setImportResult(result);
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : 'The import request failed.',
      );
    }
  }, [selectedFile, overwriteExisting, onImport]);

  const resetDialog = useCallback(() => {
    setSelectedFile(null);
    setOverwriteExisting(false);
    setFileError(null);
    setImportResult(null);
    setRequestError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleClose = useCallback(() => {
    if (isLoading) {
      return;
    }

    resetDialog();
    onOpenChange(false);
  }, [isLoading, onOpenChange, resetDialog]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) {
        onOpenChange(true);
        return;
      }

      handleClose();
    },
    [handleClose, onOpenChange],
  );

  const handleBackToImport = useCallback(() => {
    setImportResult(null);
    setRequestError(null);
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b px-4 py-5 pr-12 text-left sm:px-6">
          <DialogTitle className="flex items-start gap-2 text-left text-pretty">
            <FileSpreadsheet
              className="mt-0.5 h-5 w-5 shrink-0 text-chart-2"
              aria-hidden="true"
            />
            {title}
          </DialogTitle>
          <DialogDescription className="text-left leading-relaxed text-pretty">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {importResult ? (
            <ImportResultView result={importResult} />
          ) : requestError ? (
            <div
              className="rounded-xl border border-destructive/30 bg-destructive/5 p-4"
              role="alert"
            >
              <div className="flex items-start gap-3">
                <CircleX
                  className="mt-0.5 h-5 w-5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-semibold">Import request failed</h3>
                  <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground">
                    {requestError}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Your selected file is still available. Return to the import
                    form to try again.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
          <div
            hidden={Boolean(importResult || requestError)}
            className="space-y-4 sm:space-y-6"
          >
            {/* Required Fields Info */}
            <div className="rounded-lg border border-chart-4/20 bg-chart-4/5 p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-chart-4"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-chart-4 mb-2">
                    Required Fields
                  </h4>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    {requiredFields.map((field) => (
                      <div key={field.name} className="flex min-w-0 flex-col">
                        <span className="break-words font-semibold text-foreground">
                          {field.name}
                        </span>
                        {field.description && (
                          <span className="break-words text-xs leading-relaxed text-muted-foreground">
                            {field.description}
                          </span>
                        )}
                        {field.example && (
                          <span className="break-words text-xs leading-relaxed text-chart-4">
                            Ex: {field.example}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Download Resources */}
            <section
              className="space-y-3"
              aria-labelledby="download-resources-heading"
            >
              <div>
                <h4
                  id="download-resources-heading"
                  className="text-sm font-semibold"
                >
                  Download Resources
                </h4>
                <p className="text-xs text-muted-foreground">
                  Start with the official template or review a filled example
                  first.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex min-w-0 flex-col justify-between gap-4 rounded-lg border border-border/60 bg-muted/50 p-3 sm:p-4">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 rounded-md bg-chart-2/10 p-2">
                      <Download
                        className="h-4 w-4 text-chart-2"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Blank Template</p>
                      <p className="break-words text-xs leading-relaxed text-muted-foreground">
                        {`Start with the official column structure for ${sheetName}.`}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onDownloadTemplate}
                    className="min-h-11 w-full sm:min-h-8"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Download Template
                  </Button>
                </div>

                {exampleDownload ? (
                  <div className="flex min-w-0 flex-col justify-between gap-4 rounded-lg border border-border/60 bg-muted/50 p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 rounded-md bg-chart-4/10 p-2">
                        <FileSpreadsheet
                          className="h-4 w-4 text-chart-4"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Filled Example</p>
                        <p className="break-words text-xs leading-relaxed text-muted-foreground">
                          {exampleDownload.description ??
                            'See correctly formatted sample data before filling your file.'}
                        </p>
                      </div>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="min-h-11 w-full sm:min-h-8"
                    >
                      <a
                        href={exampleDownload.href}
                        download={exampleDownload.filename}
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        Download Example
                      </a>
                    </Button>
                  </div>
                ) : null}
              </div>
            </section>

            {/* File Upload Area */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`
                relative rounded-xl border-2 border-dashed p-5 text-center
                transition-[border-color,background-color,transform,box-shadow] duration-200
                focus-within:border-chart-2 focus-within:ring-2 focus-within:ring-chart-2/30
                ${
                  isDragging
                    ? 'border-chart-2 bg-chart-2/5 scale-[1.02]'
                    : 'border-border hover:border-chart-2/50 hover:bg-muted/30'
                }
                ${selectedFile ? 'bg-chart-2/5 border-chart-2/50' : ''}
                sm:p-8
              `}
            >
              <input
                id={fileInputId}
                ref={fileInputRef}
                type="file"
                name="excel-import-file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                aria-label="Choose an Excel file"
                aria-describedby={
                  fileError
                    ? `${fileInputId}-error`
                    : selectedFile
                      ? undefined
                      : `${fileInputId}-help`
                }
                className="sr-only"
              />

              {selectedFile ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="p-3 rounded-full bg-chart-2/20">
                    <CheckCircle
                      className="h-8 w-8 text-chart-2"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 max-w-full">
                    <p
                      className="break-all font-medium text-foreground"
                      title={selectedFile.name}
                    >
                      {selectedFile.name}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      setFileError(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                    className="min-h-11 text-destructive hover:text-destructive sm:min-h-8"
                  >
                    <X className="mr-1 h-3 w-3" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor={fileInputId}
                  className="flex cursor-pointer touch-manipulation flex-col items-center gap-3"
                >
                  <div className="rounded-full bg-muted p-3">
                    <Upload
                      className="h-8 w-8 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <span>
                    <span className="block font-medium text-foreground">
                      Choose an Excel file
                    </span>
                    <span
                      id={`${fileInputId}-help`}
                      className="mt-1 block text-sm leading-relaxed text-muted-foreground"
                    >
                      Tap to browse, or drop a file here. Supports .xlsx and
                      .xls files.
                    </span>
                  </span>
                </label>
              )}
            </div>

            {fileError ? (
              <p
                id={`${fileInputId}-error`}
                role="alert"
                className="text-sm leading-relaxed text-destructive"
              >
                {fileError}
              </p>
            ) : null}

            {/* Overwrite Checkbox */}
            <div className="flex items-start space-x-3 rounded-lg border border-chart-3/20 bg-chart-3/5 p-3 sm:p-4">
              <Checkbox
                id="overwrite"
                checked={overwriteExisting}
                onCheckedChange={(checked) =>
                  setOverwriteExisting(checked as boolean)
                }
              />
              <div className="grid min-w-0 gap-1.5 leading-none">
                <Label
                  htmlFor="overwrite"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Overwrite existing data
                </Label>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {overwriteExisting
                    ? 'All existing data will be replaced with the imported data.'
                    : 'New data will be added to existing data.'}
                </p>
              </div>
            </div>

            {/* Preview Section */}
            {previewData && previewData.length > 0 && (
              <section
                className="min-w-0 space-y-3"
                aria-labelledby="import-preview-heading"
              >
                <div className="flex items-center justify-between">
                  <h4
                    id="import-preview-heading"
                    className="text-sm font-semibold"
                  >
                    Preview
                  </h4>
                  <Badge variant="secondary">{previewData.length} rows</Badge>
                </div>
                <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {Object.keys(previewData[0]).map((key) => (
                          <TableHead key={key} className="text-xs">
                            {key}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.slice(0, 5).map((row, idx) => (
                        <TableRow key={idx}>
                          {Object.values(row).map((value, vIdx) => (
                            <TableCell key={vIdx} className="text-xs">
                              {String(value).length > 30
                                ? String(value).substring(0, 30) + '…'
                                : String(value)}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {previewData.length > 5 && (
                  <p className="text-xs text-center text-muted-foreground">
                    Showing 5 of {previewData.length} rows
                  </p>
                )}
              </section>
            )}
          </div>
        </div>

        <DialogFooter className="shrink-0 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
          {importResult || requestError ? (
            <>
              <Button
                variant="outline"
                onClick={handleBackToImport}
                className="min-h-11 w-full sm:min-h-9 sm:w-auto"
              >
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                Back to import
              </Button>
              <Button
                onClick={handleClose}
                className="min-h-11 w-full sm:min-h-9 sm:w-auto"
              >
                <CheckCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                Done
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isLoading}
                className="min-h-11 w-full sm:min-h-9 sm:w-auto"
              >
                <X className="mr-2 h-4 w-4" aria-hidden="true" />
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={!selectedFile || isLoading}
                className="min-h-11 w-full bg-gradient-to-r from-chart-2 to-chart-2/90 hover:opacity-90 sm:min-h-9 sm:w-auto"
              >
                {isLoading ? (
                  <>
                    <div
                      className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                      aria-hidden="true"
                    />
                    Importing…
                  </>
                ) : (
                  <>
                    <FileSpreadsheet
                      className="mr-2 h-4 w-4"
                      aria-hidden="true"
                    />
                    Import Data
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
