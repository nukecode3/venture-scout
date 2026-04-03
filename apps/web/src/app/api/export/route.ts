import { executeTool } from "@/lib/tool-executor";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    destination: "notion" | "airtable";
    startups: unknown[];
    config: Record<string, string>;
  };

  const toolName =
    body.destination === "notion" ? "export_to_notion" : "export_to_airtable";

  const input =
    body.destination === "notion"
      ? { startups: body.startups, databaseId: body.config.databaseId }
      : {
          startups: body.startups,
          baseId: body.config.baseId,
          tableName: body.config.tableName,
        };

  const { result, isError } = await executeTool(toolName, input);

  if (isError) {
    return NextResponse.json({ error: result }, { status: 500 });
  }

  return NextResponse.json(result);
}
