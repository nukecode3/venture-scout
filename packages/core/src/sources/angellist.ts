import { RateLimiter } from "../utils/rate-limit.js";
import { normalizeStage, normalizePartialStartup } from "../utils/normalize.js";
import type { Startup, DataSource } from "../types/index.js";
import type { SearchParams } from "../types/search.js";

const API_BASE = "https://api.wellfound.com/graphql";

export class AngelListSource {
  private rateLimiter = new RateLimiter(10, 5);
  private source: DataSource = "angellist";

  constructor(private apiKey: string) {}

  async searchStartups(params: SearchParams): Promise<Startup[]> {
    await this.rateLimiter.acquire();

    const query = `
      query SearchStartups($market: String!, $stage: [String!], $limit: Int) {
        startups(
          filter: {
            market: $market
            stage: $stage
            raised: "0-1000000"
          }
          first: $limit
        ) {
          edges {
            node {
              id
              name
              companyUrl
              highConcept
              markets { name }
              companySize
              locations { name }
              launchDate
              stage { name }
            }
          }
        }
      }
    `;

    const response = await fetch(API_BASE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        query,
        variables: {
          market: params.vertical,
          stage: params.stage || ["seed"],
          limit: params.maxResults || 25,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`AngelList API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as {
      data?: {
        startups?: {
          edges: Array<{
            node: {
              id: string;
              name: string;
              companyUrl?: string;
              highConcept?: string;
              markets?: Array<{ name: string }>;
              companySize?: string;
              locations?: Array<{ name: string }>;
              launchDate?: string;
              stage?: { name: string };
            };
          }>;
        };
      };
    };

    const edges = data.data?.startups?.edges || [];

    return edges.map((edge) => {
      const node = edge.node;
      const domain = node.companyUrl
        ? new URL(node.companyUrl).hostname
        : "";

      return normalizePartialStartup({
        name: node.name,
        domain,
        description: node.highConcept || "",
        vertical: (node.markets || []).map((m) => m.name).join(", ") || params.vertical,
        stage: normalizeStage(node.stage?.name || "seed"),
        location: (node.locations || []).map((l) => l.name).join(", "),
        foundedYear: node.launchDate ? new Date(node.launchDate).getFullYear() : 0,
        sources: [this.source],
      });
    });
  }

  async test(): Promise<boolean> {
    try {
      const response = await fetch(API_BASE, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          query: "{ __typename }",
        }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
