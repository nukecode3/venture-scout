import type { ScoredStartup, Startup } from "@venture-scout/core";

export interface ToolCallInfo {
  toolName: string;
  status: "running" | "complete" | "error";
  input: Record<string, unknown>;
  output?: unknown;
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  toolCalls?: ToolCallInfo[];
  structuredData?: ScoredStartup[] | Startup[];
}

export interface SavedSearch {
  id: string;
  name: string;
  query: string;
  createdAt: string;
  messageCount: number;
}

export type SSEEvent =
  | { type: "text"; content: string }
  | { type: "tool_start"; name: string; input: Record<string, unknown> }
  | { type: "tool_end"; name: string; durationMs: number }
  | { type: "results"; data: unknown[] }
  | { type: "error"; message: string }
  | { type: "done" };
