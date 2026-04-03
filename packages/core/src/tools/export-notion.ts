import { z } from "zod";
import { Client } from "@notionhq/client";
import type { ToolDefinition } from "./tool-definition.js";
import type { ScoredStartup } from "../types/scoring.js";
import type { ExportResult } from "../types/export.js";

const inputSchema = z.object({
  startups: z.array(z.any()).describe("Array of ScoredStartup objects to export"),
  databaseId: z.string().describe("Notion database ID to export to"),
});

type ExportNotionInput = z.infer<typeof inputSchema>;

export const exportToNotionTool: ToolDefinition<ExportNotionInput, ExportResult> = {
  name: "export_to_notion",
  description:
    "Export scored startups to a Notion database. Creates a page for each startup " +
    "with properties: name, vertical, stage, score, funding, location, founders, and description.",
  inputSchema,
  async execute(input, context) {
    const apiKey = context?.notionApiKey;
    if (!apiKey) {
      return {
        exportedCount: 0,
        failedCount: input.startups.length,
        destinationUrl: "",
        errors: ["NOTION_API_KEY not configured"],
      };
    }

    const notion = new Client({ auth: apiKey });
    const startups = input.startups as ScoredStartup[];
    let exportedCount = 0;
    const errors: string[] = [];

    for (const startup of startups) {
      try {
        await notion.pages.create({
          parent: { database_id: input.databaseId },
          properties: {
            Name: {
              title: [{ text: { content: startup.name } }],
            },
            Vertical: {
              select: { name: startup.vertical || "Unknown" },
            },
            Stage: {
              select: { name: startup.stage || "seed" },
            },
            Score: {
              number: startup.scores?.overall || 0,
            },
            "Total Funding": {
              number: startup.totalFundingUsd || 0,
            },
            Location: {
              rich_text: [{ text: { content: startup.location || "" } }],
            },
            Founders: {
              rich_text: [
                {
                  text: {
                    content: (startup.founders || [])
                      .map((f) => `${f.name} (${f.role})`)
                      .join(", "),
                  },
                },
              ],
            },
            Description: {
              rich_text: [{ text: { content: (startup.description || "").slice(0, 2000) } }],
            },
            Domain: {
              url: startup.domain ? `https://${startup.domain}` : null,
            },
            Reasoning: {
              rich_text: [{ text: { content: startup.reasoning || "" } }],
            },
          },
        });
        exportedCount++;
      } catch (err) {
        errors.push(`Failed to export ${startup.name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return {
      exportedCount,
      failedCount: startups.length - exportedCount,
      destinationUrl: `https://notion.so/${input.databaseId.replace(/-/g, "")}`,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
};
