import type { ToolDefinition } from "./tool-definition.js";
import { searchStartupsTool } from "./search-startups.js";
import { enrichCompanyTool } from "./enrich-company.js";
import { scoreStartupsTool } from "./score-startups.js";
import { exportToNotionTool } from "./export-notion.js";
import { exportToAirtableTool } from "./export-airtable.js";

export const allTools: ToolDefinition[] = [
  searchStartupsTool,
  enrichCompanyTool,
  scoreStartupsTool,
  exportToNotionTool,
  exportToAirtableTool,
];

export function getToolByName(name: string): ToolDefinition | undefined {
  return allTools.find((t) => t.name === name);
}

export { searchStartupsTool } from "./search-startups.js";
export { enrichCompanyTool } from "./enrich-company.js";
export { scoreStartupsTool } from "./score-startups.js";
export { exportToNotionTool } from "./export-notion.js";
export { exportToAirtableTool } from "./export-airtable.js";
export type { ToolDefinition, ToolContext } from "./tool-definition.js";
