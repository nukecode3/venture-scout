import { z } from "zod";
import type { ToolDefinition } from "./tool-definition";
import { getDb, searchCompanies, getCompanyWithDetails, getStats, getAllCompanies } from "../db/database";

const inputSchema = z.object({
  action: z.enum(["search", "details", "stats", "list"]).describe("What to query"),
  query: z.string().optional().describe("Search query (for 'search' action)"),
  vertical: z.string().optional().describe("Filter by vertical"),
  stage: z.string().optional().describe("Filter by stage"),
  companyId: z.string().optional().describe("Company ID (for 'details' action)"),
  limit: z.number().optional().default(50).describe("Max results (for 'list' action)"),
});

type QueryInput = z.infer<typeof inputSchema>;

export const queryDatabaseTool: ToolDefinition<QueryInput, unknown> = {
  name: "query_database",
  description:
    "Query the local startup database. Actions: " +
    "'search' — find companies by keyword/vertical/stage, " +
    "'details' — get full profile for a company, " +
    "'stats' — get database statistics, " +
    "'list' — list recent companies.",
  inputSchema,
  async execute(input) {
    const db = getDb();

    switch (input.action) {
      case "search":
        if (!input.query) return { error: "query is required for search action" };
        return searchCompanies(db, input.query, input.vertical, input.stage);

      case "details":
        if (!input.companyId) return { error: "companyId is required for details action" };
        return getCompanyWithDetails(db, input.companyId);

      case "stats":
        return getStats(db);

      case "list":
        return getAllCompanies(db, input.limit || 50, 0);

      default:
        return { error: `Unknown action: ${input.action}` };
    }
  },
};
