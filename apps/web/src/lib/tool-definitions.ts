import { allTools } from "@venture-scout/core";
import { zodToJsonSchema } from "zod-to-json-schema";
import type Anthropic from "@anthropic-ai/sdk";

export function getAnthropicTools(): Anthropic.Tool[] {
  return allTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: zodToJsonSchema(tool.inputSchema, {
      target: "openApi3",
    }) as Anthropic.Tool["input_schema"],
  }));
}
