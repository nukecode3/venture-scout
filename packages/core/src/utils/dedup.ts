import type { Startup } from "../types/index.js";

function normalizeDomain(domain: string): string {
  return domain
    .toLowerCase()
    .replace(/^(https?:\/\/)?(www\.)?/, "")
    .replace(/\/$/, "");
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= a.length; i++) matrix[i] = [i];
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function isSimilar(a: string, b: string, threshold = 0.3): boolean {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return true;
  return levenshtein(a, b) / maxLen <= threshold;
}

export function deduplicateStartups(startups: Startup[]): Startup[] {
  const seen = new Map<string, Startup>();

  for (const startup of startups) {
    const domainKey = normalizeDomain(startup.domain);
    const nameKey = normalizeName(startup.name);

    let matched = false;
    for (const [key, existing] of seen) {
      const existingDomain = normalizeDomain(existing.domain);
      const existingName = normalizeName(existing.name);

      if (domainKey === existingDomain || isSimilar(nameKey, existingName)) {
        // Merge: keep the one with more data, combine sources
        const merged = existing.sources.length >= startup.sources.length
          ? { ...existing }
          : { ...startup };
        merged.sources = [...new Set([...existing.sources, ...startup.sources])];
        if (!merged.description && startup.description) merged.description = startup.description;
        if (!merged.location && startup.location) merged.location = startup.location;
        seen.set(key, merged);
        matched = true;
        break;
      }
    }

    if (!matched) {
      seen.set(`${domainKey}:${nameKey}`, startup);
    }
  }

  return Array.from(seen.values());
}
