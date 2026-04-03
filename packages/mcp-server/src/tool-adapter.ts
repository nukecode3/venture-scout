import { zodToJsonSchema } from "zod-to-json-schema";
import type { ToolDefinition, ToolContext } from "@venture-scout/core";

export interface MCPToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

export function getToolJsonSchema(tool: ToolDefinition): Record<string, unknown> {
  return zodToJsonSchema(tool.inputSchema, { target: "openApi3" }) as Record<string, unknown>;
}

export async function executeToolForMCP(
  tool: ToolDefinition,
  args: Record<string, unknown>,
  context: ToolContext,
): Promise<MCPToolResult> {
  try {
    const input = tool.inputSchema.parse(args);
    const result = await tool.execute(input, context);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      content: [{ type: "text", text: `Error: ${message}` }],
      isError: true,
    };
  }
}
