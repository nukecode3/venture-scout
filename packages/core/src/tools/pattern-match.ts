import { z } from "zod";
import type { ToolDefinition } from "./tool-definition";
import { getDb } from "../db/database";
import {
  indexPGEssays,
  indexSuccessPatterns,
  indexPortfolioPatterns,
  findSimilarSuccesses,
  findPGPatterns,
  getStoreStats,
} from "../vectors/index";

const inputSchema = z.object({
  action: z.enum([
    "index_pg_essays",
    "index_success_patterns",
    "find_similar",
    "find_pg_patterns",
    "stats",
  ]).describe("What to do"),
  description: z
    .string()
    .optional()
    .describe("Startup description (for find_similar and find_pg_patterns)"),
  category: z
    .enum(["yc-success", "portfolio-success"])
    .optional()
    .describe("Which success patterns to search"),
  maxEssays: z
    .number()
    .optional()
    .describe("Max number of PG essays to index"),
  topK: z.number().optional().default(5).describe("Number of results to return"),
});

type PatternInput = z.infer<typeof inputSchema>;

export const patternMatchTool: ToolDefinition<PatternInput, unknown> = {
  name: "pattern_match",
  description:
    "Pattern matching against the vector knowledge base. Actions:\n" +
    "- index_pg_essays: Scrape and embed Paul Graham's essays for pattern matching\n" +
    "- index_success_patterns: Index YC and portfolio companies as success patterns\n" +
    "- find_similar: Find which successful companies a startup most resembles\n" +
    "- find_pg_patterns: Find which PG essays best match a startup's approach\n" +
    "- stats: Get vector store statistics",
  inputSchema,
  async execute(input, context) {
    const voyageApiKey = context?.webSearchApiKey; // reuse web search key slot for Voyage

    switch (input.action) {
      case "index_pg_essays":
        return indexPGEssays({
          maxEssays: input.maxEssays || 30,
          voyageApiKey,
        });

      case "index_success_patterns": {
        const db = getDb();
        const ycResult = await indexSuccessPatterns(db, { voyageApiKey });
        const portfolioResult = await indexPortfolioPatterns(db, { voyageApiKey });
        return {
          ycIndexed: ycResult.indexed,
          portfolioIndexed: portfolioResult.indexed,
        };
      }

      case "find_similar":
        if (!input.description) return { error: "description is required" };
        return findSimilarSuccesses(input.description, {
          category: input.category,
          topK: input.topK,
          voyageApiKey,
        });

      case "find_pg_patterns":
        if (!input.description) return { error: "description is required" };
        return findPGPatterns(input.description, {
          topK: input.topK,
          voyageApiKey,
        });

      case "stats":
        return getStoreStats();

      default:
        return { error: `Unknown action: ${input.action}` };
    }
  },
};
