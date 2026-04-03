import { getToolByName } from "@venture-scout/core";
import type { ToolContext } from "@venture-scout/core";

function getToolContext(): ToolContext {
  return {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    crunchbaseApiKey: process.env.CRUNCHBASE_API_KEY,
    pitchbookApiKey: process.env.PITCHBOOK_API_KEY,
    angellistApiKey: process.env.ANGELLIST_API_KEY,
    webSearchApiKey: process.env.WEB_SEARCH_API_KEY,
    notionApiKey: process.env.NOTION_API_KEY,
    airtableApiKey: process.env.AIRTABLE_API_KEY,
  };
}

export async function executeTool(
  name: string,
  input: unknown,
): Promise<{ result: unknown; isError: boolean }> {
  const tool = getToolByName(name);
  if (!tool) {
    return { result: `Unknown tool: ${name}`, isError: true };
  }

  try {
    const parsed = tool.inputSchema.parse(input);
    const result = await tool.execute(parsed, getToolContext());
    return { result, isError: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { result: `Tool error: ${message}`, isError: true };
  }
}
