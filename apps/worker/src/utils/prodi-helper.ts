export function normalizeProdiValues(prodi: string | string[]): string[] {
  const values = Array.isArray(prodi) ? prodi : String(prodi).split(',');
  const seen = new Set<string>();

  return values
    .map((value) => value.trim())
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function hasProdiOverlap(left: string | string[], right: string | string[]): boolean {
  const rightKeys = new Set(normalizeProdiValues(right).map((value) => value.toLowerCase()));
  return normalizeProdiValues(left).some((value) => rightKeys.has(value.toLowerCase()));
}

export function formatProdiLabel(prodi: string | string[]): string {
  return normalizeProdiValues(prodi).join(', ');
}

export function buildProdiDayKeys(prodi: string | string[], day: string): string[] {
  return normalizeProdiValues(prodi).map((value) => `${value}_${day}`);
}

export function isSaturdayAllowedForProdi(prodi: string | string[]): boolean {
  return normalizeProdiValues(prodi).every((value) =>
    value.toLowerCase().includes('magister manajemen'),
  );
}
