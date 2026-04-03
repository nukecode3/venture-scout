import type { ToolDefinition } from "./tool-definition";
import { searchStartupsTool } from "./search-startups";
import { enrichCompanyTool } from "./enrich-company";
import { scoreStartupsTool } from "./score-startups";
import { exportToNotionTool } from "./export-notion";
import { exportToAirtableTool } from "./export-airtable";
import { ingestDataTool } from "./ingest-data";
import { queryDatabaseTool } from "./query-database";
import { patternMatchTool } from "./pattern-match";
import { analyzeDealTool } from "./analyze-deal";
import { outreachTool } from "./outreach";

export const allTools: ToolDefinition[] = [
  searchStartupsTool,
  enrichCompanyTool,
  scoreStartupsTool,
  exportToNotionTool,
  exportToAirtableTool,
  ingestDataTool,
  queryDatabaseTool,
  patternMatchTool,
  analyzeDealTool,
  outreachTool,
];

export function getToolByName(name: string): ToolDefinition | undefined {
  return allTools.find((t) => t.name === name);
}

export { searchStartupsTool } from "./search-startups";
export { enrichCompanyTool } from "./enrich-company";
export { scoreStartupsTool } from "./score-startups";
export { exportToNotionTool } from "./export-notion";
export { exportToAirtableTool } from "./export-airtable";
export { ingestDataTool } from "./ingest-data";
export { queryDatabaseTool } from "./query-database";
export { patternMatchTool } from "./pattern-match";
export { analyzeDealTool } from "./analyze-deal";
export { outreachTool } from "./outreach";
export type { ToolDefinition, ToolContext } from "./tool-definition";
