import type { DatabaseData } from "../db/database";
import { scrapeYCCompanies } from "./yc-scraper";
import { scrapeA16ZPortfolio, scrapeA16ZNews } from "./a16z-scraper";
import { scrapeSequoiaPortfolio, scrapeSequoiaArc } from "./sequoia-scraper";
import { scrapeTechCrunchFunding, scrapeProductHunt } from "./news-scraper";

export interface IngestionResult {
  source: string;
  found: number;
  new: number;
  error?: string;
}

export interface IngestionSummary {
  results: IngestionResult[];
  totalFound: number;
  totalNew: number;
  durationMs: number;
}

// Run all scrapers
export async function runFullIngestion(
  db: DatabaseData,
  options: {
    sources?: string[];  // Subset of sources to run. Default: all
    ycBatch?: string;
    ycIndustry?: string;
    sector?: string;
  } = {},
): Promise<IngestionSummary> {
  const startTime = Date.now();
  const results: IngestionResult[] = [];
  const sources = options.sources || ["yc", "a16z", "sequoia", "techcrunch", "producthunt"];

  const scrapers: Record<string, () => Promise<{ found: number; new: number }>> = {
    yc: () =>
      scrapeYCCompanies(db, {
        batch: options.ycBatch,
        industry: options.ycIndustry,
      }),
    a16z: () => scrapeA16ZPortfolio(db, { sector: options.sector }),
    "a16z-news": () => scrapeA16ZNews(db),
    sequoia: () => scrapeSequoiaPortfolio(db, { sector: options.sector }),
    "sequoia-arc": () => scrapeSequoiaArc(db),
    techcrunch: () => scrapeTechCrunchFunding(db, { query: "seed funding" }),
    producthunt: () => scrapeProductHunt(db),
  };

  for (const source of sources) {
    const scraperFn = scrapers[source];
    if (!scraperFn) {
      results.push({ source, found: 0, new: 0, error: `Unknown source: ${source}` });
      continue;
    }

    try {
      console.log(`Scraping ${source}...`);
      const result = await scraperFn();
      results.push({ source, found: result.found, new: result.new });
      console.log(`  ${source}: found ${result.found}, new ${result.new}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({ source, found: 0, new: 0, error: msg });
      console.error(`  ${source}: ERROR - ${msg}`);
    }
  }

  const totalFound = results.reduce((s, r) => s + r.found, 0);
  const totalNew = results.reduce((s, r) => s + r.new, 0);

  return {
    results,
    totalFound,
    totalNew,
    durationMs: Date.now() - startTime,
  };
}

export { scrapeYCCompanies, scrapeYCCompanyDetail } from "./yc-scraper";
export { scrapeA16ZPortfolio, scrapeA16ZNews } from "./a16z-scraper";
export { scrapeSequoiaPortfolio, scrapeSequoiaArc } from "./sequoia-scraper";
export { scrapeTechCrunchFunding, scrapeProductHunt } from "./news-scraper";
