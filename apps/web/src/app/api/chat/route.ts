import { getAnthropicClient } from "@/lib/anthropic";
import { getAnthropicTools } from "@/lib/tool-definitions";
import { executeTool } from "@/lib/tool-executor";
import type Anthropic from "@anthropic-ai/sdk";

const SYSTEM_PROMPT = `You are Venture Scout, an AI-powered VC operating system for sourcing and evaluating seed-stage startups.

## Your Tools (11 total)

**Data Ingestion:**
- ingest_data: Scrape startups from YC, a16z, Sequoia, TechCrunch, ProductHunt
- query_database: Search/browse the local startup database

**Discovery:**
- search_startups: Search external APIs (Crunchbase, PitchBook, AngelList, web)
- enrich_company: Deep profile on a company (founders, funding, traction)
- score_startups: Score and rank startups on multiple dimensions

**Intelligence:**
- pattern_match: Vector similarity search — find PG essay patterns, compare to YC successes
- analyze_deal: Run AI agents for market research, founder analysis, or full deal scoring

**Outreach & Export:**
- outreach: Draft personalized cold emails, follow-ups, or IC deal memos
- export_to_notion: Push to Notion
- export_to_airtable: Push to Airtable

## Workflow
1. Check local database first (query_database). If empty, suggest ingest_data.
2. Search external sources to supplement (search_startups).
3. For promising companies: enrich, then run analyze_deal for deep scoring.
4. Use pattern_match to compare against YC success patterns and PG essays.
5. Draft outreach emails or deal memos for top picks.
6. Export to Notion/Airtable for team collaboration.

Be concise, data-driven, and opinionated. Most startups are a pass — only flag the genuinely compelling ones. Always note data gaps honestly.`;

function sseEncode(event: Record<string, unknown>): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(request: Request) {
  const { messages } = (await request.json()) as {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  };

  const client = getAnthropicClient();
  const tools = getAnthropicTools();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        await runAgentLoop(client, tools, messages, controller, encoder);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(sseEncode({ type: "error", message: msg })));
      } finally {
        controller.enqueue(encoder.encode(sseEncode({ type: "done" })));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

async function runAgentLoop(
  client: Anthropic,
  tools: Anthropic.Tool[],
  messages: Anthropic.MessageParam[],
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
) {
  const conversationMessages = [...messages];
  let continueLoop = true;

  while (continueLoop) {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      tools,
      messages: conversationMessages,
      stream: true,
    });

    let currentToolUseId = "";
    let currentToolName = "";
    let toolInputJson = "";
    let hasToolUse = false;
    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for await (const event of response) {
      if (event.type === "content_block_start") {
        if (event.content_block.type === "text") {
          // text block starting
        } else if (event.content_block.type === "tool_use") {
          currentToolUseId = event.content_block.id;
          currentToolName = event.content_block.name;
          toolInputJson = "";
          hasToolUse = true;
          controller.enqueue(
            encoder.encode(
              sseEncode({ type: "tool_start", name: currentToolName, input: {} })
            )
          );
        }
      } else if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") {
          controller.enqueue(
            encoder.encode(sseEncode({ type: "text", content: event.delta.text }))
          );
        } else if (event.delta.type === "input_json_delta") {
          toolInputJson += event.delta.partial_json;
        }
      } else if (event.type === "content_block_stop") {
        if (currentToolName && toolInputJson) {
          const startTime = Date.now();
          let input: Record<string, unknown> = {};
          try {
            input = JSON.parse(toolInputJson);
          } catch {
            input = {};
          }

          const { result, isError } = await executeTool(currentToolName, input);
          const durationMs = Date.now() - startTime;

          controller.enqueue(
            encoder.encode(
              sseEncode({ type: "tool_end", name: currentToolName, durationMs })
            )
          );

          // Check if result contains startup data to send to frontend
          if (
            !isError &&
            result &&
            typeof result === "object" &&
            "startups" in (result as Record<string, unknown>)
          ) {
            controller.enqueue(
              encoder.encode(
                sseEncode({
                  type: "results",
                  data: (result as { startups: unknown[] }).startups,
                })
              )
            );
          } else if (!isError && Array.isArray(result)) {
            controller.enqueue(
              encoder.encode(sseEncode({ type: "results", data: result }))
            );
          }

          toolResults.push({
            type: "tool_result",
            tool_use_id: currentToolUseId,
            content: JSON.stringify(result),
            is_error: isError,
          });

          currentToolName = "";
          toolInputJson = "";
          currentToolUseId = "";
        }
      } else if (event.type === "message_stop") {
        // handled below
      }
    }

    if (hasToolUse && toolResults.length > 0) {
      // Append assistant message with tool use, then tool results
      conversationMessages.push({
        role: "assistant",
        content: [
          ...toolResults.map((tr) => ({
            type: "tool_use" as const,
            id: tr.tool_use_id,
            name: currentToolName || "unknown",
            input: {},
          })),
        ],
      });
      conversationMessages.push({
        role: "user",
        content: toolResults,
      });
    } else {
      continueLoop = false;
    }
  }
}
