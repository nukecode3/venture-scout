import * as cheerio from "cheerio";

import { upsertCompany, logScrape, type DatabaseData } from "../db/database";
import { RateLimiter } from "../utils/rate-limit";

const rateLimiter = new RateLimiter(3, 1);

// Scrape TechCrunch for recent funding announcements
export async function scrapeTechCrunchFunding(
  db: DatabaseData,
  options: {
    query?: string; // e.g. "seed funding", "series a"
    maxPages?: number;
  } = {},
): Promise<{ found: number; new: number }> {
  const query = options.query || "seed funding startup";
  const maxPages = options.maxPages || 3;
  let totalFound = 0;
  let totalNew = 0;

  try {
    for (let page = 1; page <= maxPages; page++) {
      await rateLimiter.acquire();

      const url = `https://techcrunch.com/?s=${encodeURIComponent(query)}&page=${page}`;
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          Accept: "text/html",
        },
      });

      if (!response.ok) break;

      const html = await response.text();
      const $ = cheerio.load(html);

      $("article, [class*='post-block']").each((_, el) => {
        const title = $(el).find("h2, h3, [class*='title']").first().text().trim();
        const excerpt = $(el).find("p, [class*='excerpt']").first().text().trim();
        const link = $(el).find("a").first().attr("href") || "";
        const date = $(el).find("time").attr("datetime") || "";

        // Match funding announcement patterns
        const fundingMatch = title.match(
          /^([A-Z][a-zA-Z0-9\s.&]+?)\s+(?:raises?|secures?|closes?|lands?|gets?|nabs?|bags?|snags?)\s+\$?([\d.]+)\s*([MmBb])/
        );

        if (fundingMatch) {
          const name = fundingMatch[1].trim();
          const amount = parseFloat(fundingMatch[2]);
          const unit = fundingMatch[3].toUpperCase();
          const amountUsd = unit === "B" ? amount * 1_000_000_000 : amount * 1_000_000;

          // Determine stage from title
          let stage = "seed";
          const titleLower = title.toLowerCase();
          if (titleLower.includes("pre-seed")) stage = "pre-seed";
          else if (titleLower.includes("series a")) stage = "series-a";
          else if (titleLower.includes("series b")) stage = "series-b";
          else if (titleLower.includes("series c") || titleLower.includes("series d")) stage = "series-c+";

          totalFound++;

          upsertCompany(db, {
            name,
            description: excerpt || title,
            stage,
            source: "techcrunch",
            source_url: link,
          });
          totalNew++;
        }
      });
    }

    logScrape(db, "techcrunch", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "techcrunch", "error", totalFound, totalNew, msg);
    return { found: totalFound, new: totalNew };
  }
}

// Scrape ProductHunt for recently launched startups
export async function scrapeProductHunt(
  db: DatabaseData,
  options: {
    topic?: string;
    daysBack?: number;
  } = {},
): Promise<{ found: number; new: number }> {
  let totalFound = 0;
  let totalNew = 0;

  try {
    await rateLimiter.acquire();

    // ProductHunt has a public-facing page for top products
    const url = options.topic
      ? `https://www.producthunt.com/topics/${encodeURIComponent(options.topic)}`
      : "https://www.producthunt.com/";

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        Accept: "text/html",
      },
    });

    if (!response.ok) return { found: 0, new: 0 };

    const html = await response.text();
    const $ = cheerio.load(html);

    $("[data-test*='post'], [class*='product-item'], a[href*='/posts/']").each((_, el) => {
      const name = $(el).find("h3, [class*='name'], [data-test*='name']").first().text().trim();
      const tagline = $(el).find("p, [class*='tagline']").first().text().trim();
      const href = $(el).attr("href") || $(el).find("a").first().attr("href") || "";
      const votes = $(el).find("[class*='vote'], [data-test*='vote']").text().trim();

      if (!name || name.length < 2) return;

      totalFound++;

      upsertCompany(db, {
        name,
        description: tagline,
        source: "producthunt",
        source_url: href.startsWith("http") ? href : `https://www.producthunt.com${href}`,
      });
      totalNew++;
    });

    logScrape(db, "producthunt", "success", totalFound, totalNew);
    return { found: totalFound, new: totalNew };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logScrape(db, "producthunt", "error", totalFound, totalNew, msg);
    return { found: totalFound, new: totalNew };
  }
}
