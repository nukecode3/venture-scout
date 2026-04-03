import { RateLimiter } from "../utils/rate-limit.js";
import { normalizePartialStartup } from "../utils/normalize.js";
import type { Startup, DataSource } from "../types/index.js";
import type { SearchParams } from "../types/search.js";

const TAVILY_API_BASE = "https://api.tavily.com";

export class WebSearchSource {
  private rateLimiter = new RateLimiter(5, 1);
  private source: DataSource = "web-search";

  constructor(private apiKey: string) {}

  async searchStartups(params: SearchParams): Promise<Startup[]> {
    await this.rateLimiter.acquire();

    const stageStr = (params.stage || ["seed"]).join(" or ");
    const query = `${stageStr} stage startups in ${params.vertical}${
      params.location ? ` based in ${params.location}` : ""
    }${params.foundedAfter ? ` founded after ${params.foundedAfter}` : ""} funding announcement`;

    const response = await fetch(`${TAVILY_API_BASE}/search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        query,
        max_results: params.maxResults || 25,
        include_domains: [
          "techcrunch.com",
          "crunchbase.com",
          "producthunt.com",
          "venturebeat.com",
          "sifted.eu",
          "pitchbook.com",
        ],
        search_depth: "advanced",
      }),
    });

    if (!response.ok) {
      throw new Error(`Web search API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as {
      results: Array<{
        title: string;
        url: string;
        content: string;
      }>;
    };

    return this.parseResults(data.results || [], params.vertical);
  }

  private parseResults(
    results: Array<{ title: string; url: string; content: string }>,
    vertical: string,
  ): Startup[] {
    const startups: Startup[] = [];

    for (const result of results) {
      // Extract company names from article titles
      // Common patterns: "CompanyName raises $Xm in seed round"
      const titleMatch = result.title.match(
        /^([A-Z][a-zA-Z0-9\s.]+?)(?:\s+raises|\s+secures|\s+closes|\s+announces|\s+launches|\s+gets)/
      );

      if (titleMatch) {
        const name = titleMatch[1].trim();
        let domain = "";
        try {
          domain = new URL(result.url).hostname;
        } catch {
          // skip invalid urls
        }

        startups.push(
          normalizePartialStartup({
            name,
            domain,
            description: result.content.slice(0, 300),
            vertical,
            stage: "seed",
            sources: [this.source],
          })
        );
      }
    }

    return startups;
  }

  async test(): Promise<boolean> {
    try {
      const response = await fetch(`${TAVILY_API_BASE}/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({ query: "test", max_results: 1 }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
