import * as cheerio from "cheerio";

import { upsertCompany, insertFounder, logScrape, type DatabaseData } from "../db/database";
import { RateLimiter } from "../utils/rate-limit";

const YC_API_BASE = "https://api.ycombinator.com/v0.1";
const YC_COMPANIES_URL = "https://www.ycombinator.com/companies";
const rateLimiter = new RateLimiter(5, 2);

interface YCCompany {
  id: number;
  name: string;
  slug: string;
  website: string;
  all_locations: string;
  long_description: string;
  one_liner: string;
  team_size: number;
  highlight_black: boolean;
  highlight_latinx: boolean;
  highlight_women: boolean;
  industry: string;
  subindustry: string;
  launched_at: number;
  tags: string[];
  top_company: boolean;
  isHiring: boolean;
  nonprofit: boolean;
  batch: string;
  status: string;
  industries: string[];
  regions: string[];
  stage: string;
  app_video_public: boolean;
  demo_day_video_public: boolean;
  app_answers: unknown;
  question_answers: boolean;
  url: string;
  api: string;
  small_logo_thumb_url: string;
  objectID: string;
}

interface YCSearchResponse {
  hits: YCCompany[];
  nbHits: number;
  page: number;
  nbPages: number;
  hitsPerPage: number;
}

export async function scrapeYCCompanies(
  db: DatabaseData,
  options: {
    batch?: string;       // e.g. "W24", "S23"
    industry?: string;    // e.g. "AI", "Fintech"
    status?: string;      // "Active", "Acquired", "Inactive", "Public"
    maxPages?: number;
  } = {},
): Promise<{ found: number; new: number }> {
  const maxPages = options.maxPages || 50;
  let totalFound = 0;
  let totalNew = 0;

  try {
    for (let page = 0; page < maxPages; page++) {
      await rateLimiter.acquire();

      const body: Record<string, unknown> = {
        hitsPerPage: 20,
        page,
        facetFilters: [],
        query: "",
      };

      const facets: string[][] = [];
      if (options.batch) facets.push([`batch:${options.batch}`]);
      if (options.industry) facets.push([`industries:${options.industry}`]);
      if (options.status) facets.push([`status:${options.status}`]);
      if (facets.length > 0) body.facetFilters = facets;

      // YC uses Algolia for their company search
      const response = await fetch(
        "https://45bwzj1sgc-dsn.algolia.net/1/indexes/YCCompany_production/query",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Algolia-API-Key": "MjBjYjRiMzY0NzdhZWY0NjExY2NhZjYxMGIxYjc2MTAwNWFkNTkwNTc4NjgxYjU0YzFhYTY2ZGQ5OGY5NDMxZnJlc3RyaWN0SW5kaWNlcz0nWUNDb21wYW55X3Byb2R1Y3Rpb24n",
            "X-Algolia-Application-Id": "45BWZJ1SGC",
          },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        // Fallback: try scraping the HTML page
        console.error(`YC Algolia API failed (${response.status}), trying HTML fallback...`);
        const htmlResult = await scrapeYCHtml(db, options);
        logScrape(db, "yc", "success", htmlResult.found, htmlResult.new);
        return htmlResult;
      }

      const data = (await response.json()) as YCSearchResponse;

      if (data.hits.length === 0) break;

      for (const hit of data.hits) {
        totalFound++;

        let domain = "";
        try {
          if (hit.website) domain = new URL(hit.website).hostname;
        } catch {
          // invalid URL
        }

        const companyId = upsertCompany(db, {
          name: hit.name,
          domain,
          description: hit.long_description || hit.one_liner || "",
          vertical: hit.industries?.join(", ") || hit.industry || "",
          stage: mapYCStage(hit.stage),
          location: hit.all_locations || "",
          founded_year: hit.launched_at ? new Date(hit.launched_at * 1000).getFullYear() : 0,
          employee_count: hit.team_size || 0,
          source: "yc",
          source_url: `https://www.ycombinator.com/companies/${hit.slug}`,
          batch: hit.batch || null,
          logo_url: hit.small_logo_thumb_url || null,
        });

        // Check if this was a new insert
        const isNew = companyId.length === 36; // UUID length
        if (isNew) totalNew++;
      }

      if (page >= data.nbPages - 1) break;
    }

    logScrape(db, "yc", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "yc", "error", totalFound, totalNew, msg);
    throw err;
  }
}

// HTML fallback scraper
async function scrapeYCHtml(
  db: DatabaseData,
  options: { batch?: string; industry?: string },
): Promise<{ found: number; new: number }> {
  let url = YC_COMPANIES_URL + "?";
  if (options.batch) url += `batch=${encodeURIComponent(options.batch)}&`;
  if (options.industry) url += `industry=${encodeURIComponent(options.industry)}&`;

  const response = await fetch(url);
  const html = await response.text();
  const $ = cheerio.load(html);

  let found = 0;
  let newCount = 0;

  // YC company cards in their directory
  $("a[class*='company']").each((_, el) => {
    const name = $(el).find("[class*='name']").text().trim();
    const description = $(el).find("[class*='description']").text().trim();
    const location = $(el).find("[class*='location']").text().trim();
    const batch = $(el).find("[class*='batch']").text().trim();
    const href = $(el).attr("href") || "";

    if (!name) return;

    found++;
    upsertCompany(db, {
      name,
      description,
      location,
      batch,
      source: "yc",
      source_url: href.startsWith("http") ? href : `https://www.ycombinator.com${href}`,
    });
    newCount++;
  });

  return { found, new: newCount };
}

// Scrape detailed info for a single YC company
export async function scrapeYCCompanyDetail(
  db: DatabaseData,
  slug: string,
): Promise<void> {
  await rateLimiter.acquire();

  const response = await fetch(`https://www.ycombinator.com/companies/${slug}`);
  if (!response.ok) return;

  const html = await response.text();
  const $ = cheerio.load(html);

  // Extract founder info from the company page
  $("[class*='founder'], [class*='team-member']").each((_, el) => {
    const name = $(el).find("[class*='name']").text().trim();
    const role = $(el).find("[class*='title'], [class*='role']").text().trim();
    const linkedin = $(el).find("a[href*='linkedin.com']").attr("href") || "";

    if (!name) return;

    // Find the company
    const company = db
      .prepare("SELECT id FROM companies WHERE source_url LIKE ?")
      .get(`%${slug}%`) as { id: string } | undefined;

    if (company) {
      insertFounder(db, company.id, {
        name,
        role: role || "Founder",
        linkedinUrl: linkedin,
      });
    }
  });
}

function mapYCStage(stage: string): string {
  if (!stage) return "seed";
  const lower = stage.toLowerCase();
  if (lower.includes("seed")) return "seed";
  if (lower.includes("series a") || lower === "a") return "series-a";
  if (lower.includes("series b") || lower === "b") return "series-b";
  if (lower.includes("series c") || lower.includes("growth")) return "series-c+";
  if (lower.includes("pre")) return "pre-seed";
  return "seed";
}
