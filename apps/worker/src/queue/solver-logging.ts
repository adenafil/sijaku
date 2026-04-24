import { readdirSync, unlinkSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type SALogOutput = 'console' | 'file' | 'both';
export type SALogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export interface ResolvedSALogging {
  output: SALogOutput;
  level: SALogLevel;
  filePath: string;
  directory: string;
  retentionDays: number;
}

const WORKER_ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_SA_LOG_DIR = resolve(WORKER_ROOT_DIR, 'logs', 'timetable-sa');
const DEFAULT_SA_LOG_RETENTION_DAYS = 14;
const JAKARTA_TIMEZONE = 'Asia/Jakarta';

export function getJakartaDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';

  return `${year}-${month}-${day}`;
}

export function resolveSALoggingConfig(date: Date = new Date()): ResolvedSALogging {
  const output =
    process.env.SA_LOG_OUTPUT === 'file' ||
    process.env.SA_LOG_OUTPUT === 'both' ||
    process.env.SA_LOG_OUTPUT === 'console'
      ? process.env.SA_LOG_OUTPUT
      : 'both';

  const level =
    process.env.SA_LOG_LEVEL === 'debug' ||
    process.env.SA_LOG_LEVEL === 'info' ||
    process.env.SA_LOG_LEVEL === 'warn' ||
    process.env.SA_LOG_LEVEL === 'error' ||
    process.env.SA_LOG_LEVEL === 'none'
      ? process.env.SA_LOG_LEVEL
      : 'info';

  const configuredLogDir = process.env.SA_LOG_DIR?.trim();
  const directory = configuredLogDir
    ? isAbsolute(configuredLogDir)
      ? configuredLogDir
      : resolve(WORKER_ROOT_DIR, configuredLogDir)
    : DEFAULT_SA_LOG_DIR;

  const retentionDaysRaw = Number(process.env.SA_LOG_RETENTION_DAYS ?? DEFAULT_SA_LOG_RETENTION_DAYS);
  const retentionDays =
    Number.isInteger(retentionDaysRaw) && retentionDaysRaw >= 0
      ? retentionDaysRaw
      : DEFAULT_SA_LOG_RETENTION_DAYS;

  return {
    output: output as SALogOutput,
    level: level as SALogLevel,
    directory,
    retentionDays,
    filePath: join(directory, `worker-${getJakartaDateString(date)}.log`),
  };
}

export function ymdToDaySerial(ymd: string): number | null {
  const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

export function cleanupOldSALogFiles(logDir: string, retentionDays: number): void {
  try {
    const todaySerial = ymdToDaySerial(getJakartaDateString());
    if (todaySerial === null) {
      return;
    }

    const files = readdirSync(logDir, { withFileTypes: true });
    for (const file of files) {
      if (!file.isFile()) {
        continue;
      }

      const match = file.name.match(/^worker-(\d{4}-\d{2}-\d{2})\.log$/);
      if (!match) {
        continue;
      }

      const fileSerial = ymdToDaySerial(match[1]!);
      if (fileSerial === null) {
        continue;
      }

      const ageDays = todaySerial - fileSerial;
      if (ageDays > retentionDays) {
        const absolutePath = join(logDir, file.name);
        unlinkSync(absolutePath);
        console.log(`🧹 Removed old SA log file: ${absolutePath}`);
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return;
    }
    console.warn('⚠️ Failed to cleanup old SA log files:', error);
  }
}
