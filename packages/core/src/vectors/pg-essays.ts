import * as cheerio from "cheerio";
import { addBatchToStore, getStoreStats } from "./vector-store";
import { RateLimiter } from "../utils/rate-limit";

const PG_BASE_URL = "https://paulgraham.com";
const rateLimiter = new RateLimiter(2, 0.5); // Be gentle with PG's server

interface PGEssay {
  title: string;
  url: string;
  content: string;
  date?: string;
}

// Get list of all PG essay URLs
async function fetchEssayList(): Promise<Array<{ title: string; url: string }>> {
  const response = await fetch(`${PG_BASE_URL}/articles.html`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; VentureScout/0.1)",
    },
  });

  if (!response.ok) throw new Error(`Failed to fetch PG articles list: ${response.status}`);

  const html = await response.text();
  const $ = cheerio.load(html);

  const essays: Array<{ title: string; url: string }> = [];

  $("a").each((_, el) => {
    const href = $(el).attr("href") || "";
    const title = $(el).text().trim();

    if (href.endsWith(".html") && title && title.length > 3 && !href.startsWith("http")) {
      essays.push({
        title,
        url: `${PG_BASE_URL}/${href}`,
      });
    }
  });

  return essays;
}

// Fetch and parse a single essay
async function fetchEssay(url: string, title: string): Promise<PGEssay> {
  await rateLimiter.acquire();

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; VentureScout/0.1)",
    },
  });

  if (!response.ok) throw new Error(`Failed to fetch essay ${url}: ${response.status}`);

  const html = await response.text();
  const $ = cheerio.load(html);

  // PG's essays are simple HTML — the content is in the body or a font/table tag
  const content = $("font").text() || $("body").text() || "";

  // Clean up
  const cleaned = content
    .replace(/\s+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, url, content: cleaned };
}

// Chunk an essay into overlapping segments for better retrieval
function chunkEssay(essay: PGEssay, chunkSize = 1500, overlap = 200): string[] {
  const text = essay.content;
  if (text.length <= chunkSize) return [text];

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + chunkSize;

    // Try to break at a sentence boundary
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf(".", end);
      if (lastPeriod > start + chunkSize / 2) {
        end = lastPeriod + 1;
      }
    }

    chunks.push(text.slice(start, end).trim());
    start = end - overlap;
  }

  return chunks;
}

// Main function: scrape all PG essays and embed them
export async function indexPGEssays(
  options: {
    maxEssays?: number;
    voyageApiKey?: string;
  } = {},
): Promise<{ total: number; indexed: number; skipped: number }> {
  const maxEssays = options.maxEssays || 999;

  // Check what's already indexed
  const stats = getStoreStats();
  const existingPG = stats.byCategory["pg-essay"] || 0;

  console.log(`Fetching PG essay list... (${existingPG} already indexed)`);
  const essayList = await fetchEssayList();
  console.log(`Found ${essayList.length} essays`);

  let indexed = 0;
  let skipped = 0;

  const toProcess = essayList.slice(0, maxEssays);

  for (const { title, url } of toProcess) {
    try {
      const essay = await fetchEssay(url, title);

      if (essay.content.length < 100) {
        skipped++;
        continue;
      }

      // Chunk the essay
      const chunks = chunkEssay(essay);

      const items = chunks.map((chunk, i) => ({
        text: chunk,
        category: "pg-essay" as const,
        metadata: {
          title: essay.title,
          url: essay.url,
          chunk_index: i,
          total_chunks: chunks.length,
        },
      }));

      await addBatchToStore(items, options.voyageApiKey);
      indexed++;

      if (indexed % 10 === 0) {
        console.log(`  Indexed ${indexed}/${toProcess.length} essays...`);
      }
    } catch (err) {
      console.error(`  Failed to index "${title}": ${err}`);
      skipped++;
    }
  }

  return { total: essayList.length, indexed, skipped };
}

// Startup-relevant PG essays (curated list for faster initial indexing)
export const KEY_PG_ESSAYS = [
  "Do Things that Don't Scale",
  "How to Start a Startup",
  "Startup = Growth",
  "Default Alive or Default Dead?",
  "How to Get Startup Ideas",
  "The 18 Mistakes That Kill Startups",
  "Be Good",
  "Six Principles for Making New Things",
  "What Startups Are Really Like",
  "Schlep Blindness",
  "How to Raise Money",
  "Investor Herd Dynamics",
  "The Hardest Lessons for Startups to Learn",
  "Why Smart People Have Bad Ideas",
  "A Fundraising Survival Guide",
  "What We Look for in Founders",
  "The Fatal Pinch",
  "Frighteningly Ambitious Startup Ideas",
  "Black Swan Farming",
  "Before the Startup",
];
