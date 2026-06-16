import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import ts from 'typescript';
import type {
  ConstraintCheckResult,
  Lecturer,
  Room,
  ScheduleEntry,
  TimetableState,
  TimeSlot,
} from '@sijaku/worker';

const workerRoot = path.resolve(__dirname, '../../../worker');
const workerEntry = path.join(workerRoot, 'index.ts');
const moduleCache = new Map<string, { exports: unknown }>();
const nodeRequire = createRequire(__filename);

function resolveWorkerModule(fromFile: string, request: string): string {
  const basePath = path.resolve(path.dirname(fromFile), request);
  const candidates = request.endsWith('.js')
    ? [basePath.replace(/\.js$/, '.ts'), basePath.replace(/\.js$/, '/index.ts')]
    : [basePath, `${basePath}.ts`, path.join(basePath, 'index.ts')];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  throw new Error(`Unable to resolve worker source module '${request}' from '${fromFile}'`);
}

function loadWorkerModule(fileName: string): unknown {
  const normalizedFileName = path.resolve(fileName);
  const cached = moduleCache.get(normalizedFileName);

  if (cached) {
    return cached.exports;
  }

  const source = fs.readFileSync(normalizedFileName, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: normalizedFileName,
  });

  const moduleRecord: { exports: unknown } = { exports: {} };
  moduleCache.set(normalizedFileName, moduleRecord);

  const localRequire = (request: string) => {
    if (request.startsWith('.')) {
      return loadWorkerModule(resolveWorkerModule(normalizedFileName, request));
    }

    return nodeRequire(request);
  };

  const compiledModule = new Function(
    'require',
    'module',
    'exports',
    '__filename',
    '__dirname',
    transpiled.outputText,
  ) as (
    require: (request: string) => unknown,
    module: { exports: unknown },
    exports: unknown,
    __filename: string,
    __dirname: string,
  ) => void;

  compiledModule(
    localRequire,
    moduleRecord,
    moduleRecord.exports,
    normalizedFileName,
    path.dirname(normalizedFileName),
  );

  return moduleRecord.exports;
}

const workerModule = loadWorkerModule(workerEntry) as typeof import('@sijaku/worker');

export const { ConstraintChecker } = workerModule;

export type { ConstraintCheckResult, Lecturer, Room, ScheduleEntry, TimetableState, TimeSlot };
