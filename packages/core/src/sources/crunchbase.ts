import { RateLimiter } from "../utils/rate-limit.js";
import { normalizeStage, normalizePartialStartup } from "../utils/normalize.js";
import type { Startup, DataSource } from "../types/index.js";
import type { SearchParams } from "../types/search.js";

const API_BASE = "https://api.crunchbase.com/api/v4";

export class CrunchbaseSource {
  private rateLimiter = new RateLimiter(10, 5);
  private source: DataSource = "crunchbase";

  constructor(private apiKey: string) {}

  async searchStartups(params: SearchParams): Promise<Startup[]> {
    await this.rateLimiter.acquire();

    const query: Record<string, unknown> = {
      field_ids: [
        "identifier",
        "short_description",
        "categories",
        "location_identifiers",
        "founded_on",
        "num_employees_enum",
        "website_url",
        "last_funding_type",
      ],
      query: [
        {
          type: "predicate",
          field_id: "categories",
          operator_id: "includes",
          values: [params.vertical],
        },
        {
          type: "predicate",
          field_id: "last_funding_type",
          operator_id: "includes",
          values: params.stage || ["seed"],
        },
      ],
      limit: params.maxResults || 25,
    };

    if (params.location) {
      query.query = [
        ...(query.query as unknown[]),
        {
          type: "predicate",
          field_id: "location_identifiers",
          operator_id: "includes",
          values: [params.location],
        },
      ];
    }

    if (params.foundedAfter) {
      query.query = [
        ...(query.query as unknown[]),
        {
          type: "predicate",
          field_id: "founded_on",
          operator_id: "gte",
          values: [`${params.foundedAfter}-01-01`],
        },
      ];
    }

    const response = await fetch(`${API_BASE}/searches/organizations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-cb-user-key": this.apiKey,
      },
      body: JSON.stringify(query),
    });

    if (!response.ok) {
      throw new Error(`Crunchbase API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as {
      entities: Array<{
        properties: {
          identifier?: { value: string; permalink: string };
          short_description?: string;
          categories?: Array<{ value: string }>;
          location_identifiers?: Array<{ value: string }>;
          founded_on?: string;
          num_employees_enum?: string;
          website_url?: string;
          last_funding_type?: string;
        };
      }>;
    };

    return (data.entities || []).map((entity) => {
      const props = entity.properties;
      const domain = props.website_url
        ? new URL(props.website_url).hostname
        : `${props.identifier?.permalink || ""}.com`;

      return normalizePartialStartup({
        name: props.identifier?.value || "",
        domain,
        description: props.short_description || "",
        vertical: (props.categories || []).map((c) => c.value).join(", ") || params.vertical,
        stage: normalizeStage(props.last_funding_type || "seed"),
        location: (props.location_identifiers || []).map((l) => l.value).join(", "),
        foundedYear: props.founded_on ? new Date(props.founded_on).getFullYear() : 0,
        sources: [this.source],
      });
    });
  }

  async test(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE}/autocompletes?query=test&limit=1`, {
        headers: { "X-cb-user-key": this.apiKey },
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
