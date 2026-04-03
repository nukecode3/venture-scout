import { RateLimiter } from "../utils/rate-limit.js";
import { normalizeStage, normalizePartialStartup } from "../utils/normalize.js";
import type { Startup, DataSource } from "../types/index.js";
import type { SearchParams } from "../types/search.js";

const API_BASE = "https://api.pitchbook.com/v1";

export class PitchBookSource {
  private rateLimiter = new RateLimiter(5, 2);
  private source: DataSource = "pitchbook";

  constructor(private apiKey: string) {}

  async searchStartups(params: SearchParams): Promise<Startup[]> {
    await this.rateLimiter.acquire();

    const queryParams = new URLSearchParams({
      keywords: params.vertical,
      dealType: (params.stage || ["seed"]).join(","),
      limit: String(params.maxResults || 25),
    });

    if (params.location) {
      queryParams.set("hqLocation", params.location);
    }
    if (params.foundedAfter) {
      queryParams.set("yearFoundedMin", String(params.foundedAfter));
    }

    const response = await fetch(`${API_BASE}/companies?${queryParams}`, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`PitchBook API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as {
      companies: Array<{
        companyName: string;
        website?: string;
        description?: string;
        verticals?: string[];
        lastDealType?: string;
        hqLocation?: string;
        yearFounded?: number;
        employeeCount?: number;
      }>;
    };

    return (data.companies || []).map((company) => {
      const domain = company.website
        ? new URL(company.website).hostname
        : "";

      return normalizePartialStartup({
        name: company.companyName,
        domain,
        description: company.description || "",
        vertical: (company.verticals || []).join(", ") || params.vertical,
        stage: normalizeStage(company.lastDealType || "seed"),
        location: company.hqLocation || "",
        foundedYear: company.yearFounded || 0,
        employeeCount: company.employeeCount,
        sources: [this.source],
      });
    });
  }

  async test(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE}/companies?keywords=test&limit=1`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}
