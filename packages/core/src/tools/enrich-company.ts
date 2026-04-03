import { z } from "zod";
import type { ToolDefinition } from "./tool-definition.js";
import type { EnrichedStartup, Founder, FundingRound, TractionMetrics } from "../types/index.js";
import { createStartupId } from "../utils/normalize.js";

const inputSchema = z.object({
  companyName: z.string().describe("Name of the company to enrich"),
  domain: z.string().optional().describe("Company website domain"),
});

type EnrichInput = z.infer<typeof inputSchema>;

export const enrichCompanyTool: ToolDefinition<EnrichInput, EnrichedStartup> = {
  name: "enrich_company",
  description:
    "Get detailed information about a specific startup including founders, " +
    "funding history, traction metrics, tech stack, and competitors. " +
    "Aggregates data from all available sources.",
  inputSchema,
  async execute(input, context) {
    // Search all sources for this specific company
    const searchPromises: Promise<Partial<EnrichmentData>>[] = [];

    if (context?.crunchbaseApiKey) {
      searchPromises.push(
        fetchCrunchbaseEnrichment(input.companyName, context.crunchbaseApiKey)
      );
    }
    if (context?.pitchbookApiKey) {
      searchPromises.push(
        fetchPitchBookEnrichment(input.companyName, context.pitchbookApiKey)
      );
    }
    if (context?.webSearchApiKey) {
      searchPromises.push(
        fetchWebEnrichment(input.companyName, context.webSearchApiKey)
      );
    }

    const results = await Promise.allSettled(searchPromises);
    const enrichments = results
      .filter((r): r is PromiseFulfilledResult<Partial<EnrichmentData>> => r.status === "fulfilled")
      .map((r) => r.value);

    return mergeEnrichments(input.companyName, input.domain || "", enrichments);
  },
};

interface EnrichmentData {
  founders: Founder[];
  fundingRounds: FundingRound[];
  traction: TractionMetrics;
  techStack: string[];
  competitors: string[];
  description: string;
  vertical: string;
  location: string;
  foundedYear: number;
  employeeCount: number;
}

function mergeEnrichments(
  name: string,
  domain: string,
  enrichments: Partial<EnrichmentData>[],
): EnrichedStartup {
  const founders: Founder[] = [];
  const fundingRounds: FundingRound[] = [];
  const techStack = new Set<string>();
  const competitors = new Set<string>();
  let traction: TractionMetrics = {};
  let description = "";
  let vertical = "";
  let location = "";
  let foundedYear = 0;
  let employeeCount = 0;

  for (const enrichment of enrichments) {
    if (enrichment.founders) founders.push(...enrichment.founders);
    if (enrichment.fundingRounds) fundingRounds.push(...enrichment.fundingRounds);
    if (enrichment.techStack) enrichment.techStack.forEach((t) => techStack.add(t));
    if (enrichment.competitors) enrichment.competitors.forEach((c) => competitors.add(c));
    if (enrichment.traction) traction = { ...traction, ...enrichment.traction };
    if (enrichment.description && enrichment.description.length > description.length) {
      description = enrichment.description;
    }
    if (enrichment.vertical) vertical = enrichment.vertical;
    if (enrichment.location) location = enrichment.location;
    if (enrichment.foundedYear) foundedYear = enrichment.foundedYear;
    if (enrichment.employeeCount) employeeCount = enrichment.employeeCount;
  }

  // Deduplicate founders by name
  const uniqueFounders = founders.filter(
    (f, i, arr) => arr.findIndex((x) => x.name.toLowerCase() === f.name.toLowerCase()) === i
  );

  // Deduplicate funding rounds by date+stage
  const uniqueRounds = fundingRounds.filter(
    (r, i, arr) => arr.findIndex((x) => x.date === r.date && x.stage === r.stage) === i
  );

  const totalFunding = uniqueRounds.reduce((sum, r) => sum + r.amountUsd, 0);

  return {
    id: createStartupId(),
    name,
    domain,
    description,
    vertical,
    stage: "seed",
    location,
    foundedYear,
    employeeCount,
    sources: [],
    founders: uniqueFounders,
    fundingRounds: uniqueRounds,
    totalFundingUsd: totalFunding,
    traction,
    techStack: [...techStack],
    competitors: [...competitors],
    lastUpdated: new Date().toISOString(),
  };
}

async function fetchCrunchbaseEnrichment(
  companyName: string,
  apiKey: string,
): Promise<Partial<EnrichmentData>> {
  const response = await fetch(
    `https://api.crunchbase.com/api/v4/entities/organizations/${encodeURIComponent(
      companyName.toLowerCase().replace(/\s+/g, "-")
    )}?field_ids=short_description,categories,location_identifiers,founded_on,num_employees_enum,funding_rounds,founders`,
    { headers: { "X-cb-user-key": apiKey } }
  );

  if (!response.ok) return {};
  const data = await response.json() as Record<string, unknown>;
  const props = (data as { properties?: Record<string, unknown> }).properties || {};

  return {
    description: (props.short_description as string) || "",
    vertical: Array.isArray(props.categories)
      ? props.categories.map((c: { value: string }) => c.value).join(", ")
      : "",
    location: Array.isArray(props.location_identifiers)
      ? props.location_identifiers.map((l: { value: string }) => l.value).join(", ")
      : "",
    foundedYear: props.founded_on ? new Date(props.founded_on as string).getFullYear() : 0,
  };
}

async function fetchPitchBookEnrichment(
  companyName: string,
  apiKey: string,
): Promise<Partial<EnrichmentData>> {
  const response = await fetch(
    `https://api.pitchbook.com/v1/companies?keywords=${encodeURIComponent(companyName)}&limit=1`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );

  if (!response.ok) return {};
  const data = await response.json() as {
    companies?: Array<{
      description?: string;
      hqLocation?: string;
      yearFounded?: number;
      employeeCount?: number;
    }>;
  };

  const company = data.companies?.[0];
  if (!company) return {};

  return {
    description: company.description || "",
    location: company.hqLocation || "",
    foundedYear: company.yearFounded || 0,
    employeeCount: company.employeeCount || 0,
  };
}

async function fetchWebEnrichment(
  companyName: string,
  apiKey: string,
): Promise<Partial<EnrichmentData>> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: `${companyName} startup founders funding team`,
      max_results: 5,
      search_depth: "advanced",
    }),
  });

  if (!response.ok) return {};
  const data = await response.json() as {
    results: Array<{ content: string }>;
  };

  // Extract what we can from web results
  const content = data.results.map((r) => r.content).join(" ");

  return {
    description: content.slice(0, 500),
  };
}
