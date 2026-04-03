import type { z } from "zod";

export interface ToolContext {
  anthropicApiKey?: string;
  crunchbaseApiKey?: string;
  pitchbookApiKey?: string;
  angellistApiKey?: string;
  webSearchApiKey?: string;
  notionApiKey?: string;
  airtableApiKey?: string;
}

export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  name: string;
  description: string;
  inputSchema: z.ZodType<TInput>;
  execute: (input: TInput, context?: ToolContext) => Promise<TOutput>;
}
