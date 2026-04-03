import * as cheerio from "cheerio";

import { upsertCompany, insertPortfolioMapping, logScrape, type DatabaseData } from "../db/database";
import { RateLimiter } from "../utils/rate-limit";

const SEQUOIA_PORTFOLIO_URL = "https://www.sequoiacap.com/our-companies/";
const rateLimiter = new RateLimiter(3, 1);

export async function scrapeSequoiaPortfolio(
  db: DatabaseData,
  options: {
    sector?: string;
  } = {},
): Promise<{ found: number; new: number }> {
  let totalFound = 0;
  let totalNew = 0;

  try {
    await rateLimiter.acquire();

    const response = await fetch(SEQUOIA_PORTFOLIO_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Accept: "text/html",
      },
    });

    if (!response.ok) {
      throw new Error(`Sequoia portfolio page returned ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const seen = new Set<string>();

    // Sequoia's company cards
    $("a[href*='/companies/'], [class*='company'], [class*='portfolio-item']").each((_, el) => {
      const name = $(el).find("h3, h4, [class*='name'], [class*='title']").first().text().trim()
        || $(el).attr("title")
        || $(el).text().trim();
      const description = $(el).find("p, [class*='description']").first().text().trim();
      const href = $(el).attr("href") || "";
      const sector = $(el).find("[class*='sector'], [class*='category']").text().trim();

      if (!name || name.length < 2 || name.length > 100) return;

      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);

      if (options.sector && sector && !sector.toLowerCase().includes(options.sector.toLowerCase())) {
        return;
      }

      totalFound++;

      const companyId = upsertCompany(db, {
        name,
        description,
        vertical: sector || "",
        source: "sequoia",
        source_url: href.startsWith("http") ? href : `https://www.sequoiacap.com${href}`,
      });

      insertPortfolioMapping(db, companyId, "sequoia", undefined, undefined, href);
      totalNew++;
    });

    logScrape(db, "sequoia", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "sequoia", "error", totalFound, totalNew, msg);
    throw err;
  }
}

// Scrape Sequoia's Arc publication for insights
export async function scrapeSequoiaArc(
  db: DatabaseData,
): Promise<{ found: number; new: number }> {
  let totalFound = 0;
  let totalNew = 0;

  try {
    await rateLimiter.acquire();

    const response = await fetch("https://www.sequoiacap.com/arc/", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
    });

    if (!response.ok) return { found: 0, new: 0 };

    const html = await response.text();
    const $ = cheerio.load(html);

    $("article, [class*='post']").each((_, el) => {
      const title = $(el).find("h2, h3").first().text().trim();
      const content = $(el).find("p").first().text().trim();
      const link = $(el).find("a").first().attr("href") || "";

      // Look for company mentions in investment announcements
      const match = title.match(
        /(?:partnering with|investing in|welcoming)\s+(.+)/i
      );
      if (match) {
        const companyName = match[1].replace(/\s+to\s+.*$/, "").trim();
        totalFound++;

        const companyId = upsertCompany(db, {
          name: companyName,
          description: content,
          source: "sequoia-arc",
          source_url: link.startsWith("http") ? link : `https://www.sequoiacap.com${link}`,
        });

        insertPortfolioMapping(db, companyId, "sequoia", undefined, undefined, link);
        totalNew++;
      }
    });

    logScrape(db, "sequoia-arc", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "sequoia-arc", "error", totalFound, totalNew, msg);
    return { found: totalFound, new: totalNew };
  }
}
