import { z } from "zod";
import Airtable from "airtable";
import type { ToolDefinition } from "./tool-definition.js";
import type { ScoredStartup } from "../types/scoring.js";
import type { ExportResult } from "../types/export.js";

const inputSchema = z.object({
  startups: z.array(z.any()).describe("Array of ScoredStartup objects to export"),
  baseId: z.string().describe("Airtable base ID"),
  tableName: z.string().describe("Airtable table name"),
});

type ExportAirtableInput = z.infer<typeof inputSchema>;

export const exportToAirtableTool: ToolDefinition<ExportAirtableInput, ExportResult> = {
  name: "export_to_airtable",
  description:
    "Export scored startups to an Airtable base. Creates a record for each startup " +
    "with fields: name, vertical, stage, score, funding, location, founders, and description.",
  inputSchema,
  async execute(input, context) {
    const apiKey = context?.airtableApiKey;
    if (!apiKey) {
      return {
        exportedCount: 0,
        failedCount: input.startups.length,
        destinationUrl: "",
        errors: ["AIRTABLE_API_KEY not configured"],
      };
    }

    const base = new Airtable({ apiKey }).base(input.baseId);
    const table = base(input.tableName);
    const startups = input.startups as ScoredStartup[];
    let exportedCount = 0;
    const errors: string[] = [];

    // Airtable allows max 10 records per batch
    const batchSize = 10;
    for (let i = 0; i < startups.length; i += batchSize) {
      const batch = startups.slice(i, i + batchSize);

      const records = batch.map((startup) => ({
        fields: {
          Name: startup.name,
          Vertical: startup.vertical || "",
          Stage: startup.stage || "seed",
          Score: startup.scores?.overall || 0,
          "Total Funding ($)": startup.totalFundingUsd || 0,
          Location: startup.location || "",
          Founders: (startup.founders || [])
            .map((f) => `${f.name} (${f.role})`)
            .join(", "),
          Description: (startup.description || "").slice(0, 5000),
          Domain: startup.domain ? `https://${startup.domain}` : "",
          Reasoning: startup.reasoning || "",
          Rank: startup.rank || 0,
        },
      }));

      try {
        await table.create(records);
        exportedCount += batch.length;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Batch ${i / batchSize + 1} failed: ${msg}`);
      }
    }

    return {
      exportedCount,
      failedCount: startups.length - exportedCount,
      destinationUrl: `https://airtable.com/${input.baseId}`,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
};
