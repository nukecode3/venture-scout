import { z } from "zod";
import type { ToolDefinition } from "./tool-definition.js";
import type { SearchResult } from "../types/search.js";
import { aggregateSearch } from "../sources/index.js";

const inputSchema = z.object({
  vertical: z.string().describe("Market vertical to search (e.g. 'AI/ML', 'climate tech', 'fintech')"),
  stage: z
    .array(z.enum(["pre-seed", "seed", "series-a", "series-b", "series-c+", "unknown"]))
    .optional()
    .default(["seed"])
    .describe("Funding stages to filter by"),
  location: z.string().optional().describe("Geographic filter (e.g. 'San Francisco', 'Europe')"),
  foundedAfter: z.number().optional().describe("Only include startups founded after this year"),
  maxResults: z.number().optional().default(25).describe("Maximum number of results to return"),
  includeWebSearch: z.boolean().optional().default(true).describe("Include web search results"),
});

type SearchInput = z.infer<typeof inputSchema>;

export const searchStartupsTool: ToolDefinition<SearchInput, SearchResult> = {
  name: "search_startups",
  description:
    "Search for startups in a given market vertical and funding stage. " +
    "Aggregates results from Crunchbase, PitchBook, AngelList, and web search. " +
    "Returns a list of startups with basic info and metadata about which sources were queried.",
  inputSchema,
  async execute(input, context) {
    return aggregateSearch(input, {
      crunchbaseApiKey: context?.crunchbaseApiKey,
      pitchbookApiKey: context?.pitchbookApiKey,
      angellistApiKey: context?.angellistApiKey,
      webSearchApiKey: input.includeWebSearch ? context?.webSearchApiKey : undefined,
    });
  },
};
