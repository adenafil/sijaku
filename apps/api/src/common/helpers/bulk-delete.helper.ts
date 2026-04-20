import { NotFoundException } from '@nestjs/common';

import type {
  BulkDeleteDto,
  BulkDeleteResultDto,
} from '../dto/bulk-delete.dto';

const DEFAULT_BATCH_SIZE = 10;

function chunkIds(ids: string[], size: number): string[][] {
  const chunks: string[][] = [];

  for (let index = 0; index < ids.length; index += size) {
    chunks.push(ids.slice(index, index + size));
  }

  return chunks;
}

export function createBulkDeleteResult(
  ids: string[],
): BulkDeleteResultDto {
  return {
    requested: ids.length,
    processed: 0,
    deleted: 0,
    failed: 0,
    results: [],
  };
}

export function normalizeBulkDeleteIds(dto: BulkDeleteDto): string[] {
  return Array.from(
    new Set(dto.ids.map((id) => id.trim()).filter(Boolean)),
  );
}

export function mapBulkDeleteError(error: unknown): string {
  if (error instanceof NotFoundException) {
    return 'Record not found';
  }

  const maybeCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (maybeCode === 'P2003') {
    return 'Record is still referenced by related data';
  }

  return 'Failed to delete record';
}

export async function runBulkDelete(
  ids: string[],
  remove: (id: string) => Promise<unknown>,
  batchSize: number = DEFAULT_BATCH_SIZE,
): Promise<BulkDeleteResultDto> {
  const result = createBulkDeleteResult(ids);

  for (const chunk of chunkIds(ids, batchSize)) {
    const settled = await Promise.allSettled(
      chunk.map(async (id) => {
        await remove(id);
        return id;
      }),
    );

    settled.forEach((item, index) => {
      const id = chunk[index];
      result.processed += 1;

      if (item.status === 'fulfilled') {
        result.deleted += 1;
        result.results.push({ id, success: true });
        return;
      }

      result.failed += 1;
      result.results.push({
        id,
        success: false,
        message: mapBulkDeleteError(item.reason),
      });
    });
  }

  return result;
}
