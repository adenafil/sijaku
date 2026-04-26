export type FlattenedViolation = {
  type: 'hard' | 'soft';
  constraintName: string;
  description: string;
};

export type ViolationDiffItem = {
  key: string;
  count: number;
};

/**
 * Flattens worker hard and soft violation arrays into one comparable list while
 * preserving violation severity for later filtering.
 */
export function flattenViolations(result: {
  hardViolations: Array<{ constraintName: string; description: string }>;
  softViolations: Array<{ constraintName: string; description: string }>;
}): FlattenedViolation[] {
  return [
    ...result.hardViolations.map((v) => ({
      type: 'hard' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
    ...result.softViolations.map((v) => ({
      type: 'soft' as const,
      constraintName: v.constraintName,
      description: v.description,
    })),
  ];
}

export function buildViolationCountMap(items: FlattenedViolation[]) {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = `${item.type}|${item.constraintName}|${item.description}`;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

/**
 * Compares two violation count maps and returns only positive deltas, which
 * lets validation report newly added and removed violations independently.
 */
export function diffViolationCountMap(
  source: Map<string, number>,
  target: Map<string, number>,
): ViolationDiffItem[] {
  const result: ViolationDiffItem[] = [];
  for (const [key, count] of source.entries()) {
    const diff = count - (target.get(key) ?? 0);
    if (diff > 0) {
      result.push({ key, count: diff });
    }
  }
  return result.sort((a, b) => b.count - a.count);
}

export function mapViolationDiff(
  items: ViolationDiffItem[],
  type: 'hard' | 'soft',
) {
  const mapped: Array<{
    type: 'hard' | 'soft';
    constraintName: string;
    description: string;
    count: number;
  }> = [];

  for (const item of items) {
    const [itemType, constraintName, description] = item.key.split('|');
    if (itemType !== type) continue;
    mapped.push({
      type,
      constraintName,
      description,
      count: item.count,
    });
  }

  return mapped;
}
