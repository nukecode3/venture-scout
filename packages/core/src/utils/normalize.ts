import { randomUUID } from "crypto";
import type { FundingStage, Startup } from "../types/index.js";

export function normalizeStage(raw: string): FundingStage {
  const lower = raw.toLowerCase().trim();
  if (lower.includes("pre-seed") || lower.includes("preseed")) return "pre-seed";
  if (lower.includes("seed")) return "seed";
  if (lower.includes("series a") || lower === "a") return "series-a";
  if (lower.includes("series b") || lower === "b") return "series-b";
  if (lower.includes("series")) return "series-c+";
  return "unknown";
}

export function createStartupId(): string {
  return randomUUID();
}

export function normalizePartialStartup(partial: Partial<Startup> & { name: string }): Startup {
  return {
    id: partial.id || createStartupId(),
    name: partial.name,
    domain: partial.domain || "",
    description: partial.description || "",
    vertical: partial.vertical || "",
    stage: partial.stage || "unknown",
    location: partial.location || "",
    foundedYear: partial.foundedYear || 0,
    employeeCount: partial.employeeCount,
    sources: partial.sources || [],
  };
}
