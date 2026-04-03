import { z } from "zod";
import type { ToolDefinition } from "./tool-definition";
import { getDb } from "../db/database";
import { runFullIngestion } from "../scrapers/index";
import type { IngestionSummary } from "../scrapers/index";

const inputSchema = z.object({
  sources: z
    .array(z.enum(["yc", "a16z", "a16z-news", "sequoia", "sequoia-arc", "techcrunch", "producthunt"]))
    .optional()
    .describe("Which sources to scrape. Default: all"),
  ycBatch: z.string().optional().describe("YC batch to filter (e.g. 'W24', 'S23')"),
  ycIndustry: z.string().optional().describe("YC industry filter (e.g. 'AI', 'Fintech')"),
  sector: z.string().optional().describe("Sector filter for a16z/Sequoia"),
});

type IngestInput = z.infer<typeof inputSchema>;

export const ingestDataTool: ToolDefinition<IngestInput, IngestionSummary> = {
  name: "ingest_data",
  description:
    "Scrape and ingest startup data from YC, a16z, Sequoia, TechCrunch, and ProductHunt. " +
    "Stores results in the local database. Run this to build up the knowledge base " +
    "before searching or analyzing startups.",
  inputSchema,
  async execute(input) {
    const db = getDb();
    return runFullIngestion(db, {
      sources: input.sources,
      ycBatch: input.ycBatch,
      ycIndustry: input.ycIndustry,
      sector: input.sector,
    });
  },
};
