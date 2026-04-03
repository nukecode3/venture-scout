#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { allTools, getToolByName } from "@venture-scout/core";
import type { ToolContext } from "@venture-scout/core";
import { getToolJsonSchema, executeToolForMCP } from "./tool-adapter.js";

const server = new Server(
  {
    name: "venture-scout",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Build context from environment variables
function getContext(): ToolContext {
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

// List all available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: allTools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: getToolJsonSchema(tool),
    })),
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  const tool = getToolByName(name);
  if (!tool) {
    return {
      content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
      isError: true,
    };
  }

  return executeToolForMCP(tool, args || {}, getContext());
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Venture Scout MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
