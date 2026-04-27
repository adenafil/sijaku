import { readFile as defaultReadFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export async function resolveUisiLogoDataUri({
  cwd = process.cwd(),
  readFile = defaultReadFile,
}: {
  cwd?: string;
  readFile?: (path: string) => Promise<Buffer>;
} = {}): Promise<string | null> {
  const candidatePaths = [
    resolve(cwd, 'apps', 'web', 'public', 'logo_uisi.png'),
    resolve(cwd, '..', 'web', 'public', 'logo_uisi.png'),
    join(cwd, 'public', 'logo_uisi.png'),
  ];

  for (const filePath of candidatePaths) {
    try {
      const binary = await readFile(filePath);
      return `data:image/png;base64,${binary.toString('base64')}`;
    } catch {
      continue;
    }
  }

  return null;
}
