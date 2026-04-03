import type { Startup, DataSource } from "../types/index.js";
import type { SearchParams, SearchResult } from "../types/search.js";
import { deduplicateStartups } from "../utils/dedup.js";
import { CrunchbaseSource } from "./crunchbase.js";
import { PitchBookSource } from "./pitchbook.js";
import { AngelListSource } from "./angellist.js";
import { WebSearchSource } from "./web-search.js";

interface SourceConfig {
  crunchbaseApiKey?: string;
  pitchbookApiKey?: string;
  angellistApiKey?: string;
  webSearchApiKey?: string;
}

interface SourceEntry {
  name: DataSource;
  search: (params: SearchParams) => Promise<Startup[]>;
}

export function createSources(config: SourceConfig): SourceEntry[] {
  const sources: SourceEntry[] = [];

  if (config.crunchbaseApiKey) {
    const client = new CrunchbaseSource(config.crunchbaseApiKey);
    sources.push({ name: "crunchbase", search: (p) => client.searchStartups(p) });
  }
  if (config.pitchbookApiKey) {
    const client = new PitchBookSource(config.pitchbookApiKey);
    sources.push({ name: "pitchbook", search: (p) => client.searchStartups(p) });
  }
  if (config.angellistApiKey) {
    const client = new AngelListSource(config.angellistApiKey);
    sources.push({ name: "angellist", search: (p) => client.searchStartups(p) });
  }
  if (config.webSearchApiKey) {
    const client = new WebSearchSource(config.webSearchApiKey);
    sources.push({ name: "web-search", search: (p) => client.searchStartups(p) });
  }

  return sources;
}

export async function aggregateSearch(
  params: SearchParams,
  config: SourceConfig,
): Promise<SearchResult> {
  const startTime = Date.now();
  const sources = createSources(config);

  if (sources.length === 0) {
    return {
      startups: [],
      metadata: {
        totalFound: 0,
        sourcesQueried: [],
        sourceStatuses: {},
        queryTimeMs: Date.now() - startTime,
      },
    };
  }

  const results = await Promise.allSettled(
    sources.map((s) => s.search(params))
  );

  const allStartups: Startup[] = [];
  const sourcesQueried: DataSource[] = [];
  const sourceStatuses: Record<string, "success" | "error" | "skipped"> = {};

  results.forEach((result, i) => {
    const source = sources[i];
    sourcesQueried.push(source.name);

    if (result.status === "fulfilled") {
      allStartups.push(...result.value);
      sourceStatuses[source.name] = "success";
    } else {
      console.error(`Source ${source.name} failed:`, result.reason);
      sourceStatuses[source.name] = "error";
    }
  });

  const deduplicated = deduplicateStartups(allStartups);

  return {
    startups: deduplicated.slice(0, params.maxResults || 25),
    metadata: {
      totalFound: deduplicated.length,
      sourcesQueried,
      sourceStatuses,
      queryTimeMs: Date.now() - startTime,
    },
  };
}

export { CrunchbaseSource } from "./crunchbase.js";
export { PitchBookSource } from "./pitchbook.js";
export { AngelListSource } from "./angellist.js";
export { WebSearchSource } from "./web-search.js";
