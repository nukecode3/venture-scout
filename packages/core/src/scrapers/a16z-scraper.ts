import * as cheerio from "cheerio";

import { upsertCompany, insertPortfolioMapping, logScrape, type DatabaseData } from "../db/database";
import { RateLimiter } from "../utils/rate-limit";

const A16Z_PORTFOLIO_URL = "https://a16z.com/portfolio/";
const rateLimiter = new RateLimiter(3, 1);

interface A16ZCompany {
  name: string;
  url: string;
  description: string;
  category: string;
  stage: string;
  website: string;
}

export async function scrapeA16ZPortfolio(
  db: DatabaseData,
  options: {
    sector?: string;  // "crypto", "bio", "games", "infrastructure", etc.
  } = {},
): Promise<{ found: number; new: number }> {
  let totalFound = 0;
  let totalNew = 0;

  try {
    await rateLimiter.acquire();

    let url = A16Z_PORTFOLIO_URL;
    if (options.sector) url += `?sector=${encodeURIComponent(options.sector)}`;

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Accept: "text/html",
      },
    });

    if (!response.ok) {
      throw new Error(`a16z portfolio page returned ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // a16z portfolio page uses various card layouts
    const companies: A16ZCompany[] = [];

    // Try multiple selectors since their page structure may change
    $("a[href*='/portfolio/'], [class*='portfolio'] a, [data-company]").each((_, el) => {
      const name = $(el).find("h3, h4, [class*='name'], [class*='title']").first().text().trim()
        || $(el).text().trim();
      const description = $(el).find("p, [class*='description']").first().text().trim();
      const href = $(el).attr("href") || "";
      const category = $(el).closest("[data-category]").attr("data-category")
        || $(el).find("[class*='category'], [class*='sector']").text().trim();

      if (name && name.length > 1 && name.length < 100) {
        companies.push({
          name,
          url: href.startsWith("http") ? href : `https://a16z.com${href}`,
          description,
          category: category || options.sector || "",
          stage: "",
          website: "",
        });
      }
    });

    // Deduplicate by name
    const seen = new Set<string>();
    for (const company of companies) {
      const key = company.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      totalFound++;

      let domain = "";
      if (company.website) {
        try {
          domain = new URL(company.website).hostname;
        } catch {}
      }

      const companyId = upsertCompany(db, {
        name: company.name,
        domain,
        description: company.description,
        vertical: company.category,
        source: "a16z",
        source_url: company.url,
      });

      insertPortfolioMapping(db, companyId, "a16z", company.stage, undefined, company.url);
      totalNew++;
    }

    logScrape(db, "a16z", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "a16z", "error", totalFound, totalNew, msg);
    throw err;
  }
}

// Scrape a16z's blog/news for recent investments
export async function scrapeA16ZNews(
  db: DatabaseData,
): Promise<{ found: number; new: number }> {
  let totalFound = 0;
  let totalNew = 0;

  try {
    await rateLimiter.acquire();

    const response = await fetch("https://a16z.com/news/", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
    });

    if (!response.ok) return { found: 0, new: 0 };

    const html = await response.text();
    const $ = cheerio.load(html);

    // Look for investment announcement patterns
    $("article, [class*='post'], [class*='article']").each((_, el) => {
      const title = $(el).find("h2, h3, [class*='title']").first().text().trim();
      const content = $(el).find("p, [class*='excerpt']").first().text().trim();
      const link = $(el).find("a").first().attr("href") || "";

      // Match patterns like "Investing in X" or "Why we led X's seed round"
      const investMatch = title.match(
        /(?:investing in|leading|backing|announcing our investment in)\s+(.+)/i
      );
      if (investMatch) {
        const companyName = investMatch[1].replace(/['']s\s.*$/, "").trim();
        totalFound++;

        upsertCompany(db, {
          name: companyName,
          description: content,
          source: "a16z-news",
          source_url: link.startsWith("http") ? link : `https://a16z.com${link}`,
        });
        totalNew++;
      }
    });

    logScrape(db, "a16z-news", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "a16z-news", "error", totalFound, totalNew, msg);
    return { found: totalFound, new: totalNew };
  }
}
