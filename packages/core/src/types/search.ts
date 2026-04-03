import type { DataSource, FundingStage, Startup } from "./startup.js";

export interface SearchParams {
  vertical: string;
  stage?: FundingStage[];
  location?: string;
  foundedAfter?: number;
  maxResults?: number;
  includeWebSearch?: boolean;
}

export interface SearchResult {
  startups: Startup[];
  metadata: {
    totalFound: number;
    sourcesQueried: DataSource[];
    sourceStatuses: Record<string, "success" | "error" | "skipped">;
    queryTimeMs: number;
  };
}
