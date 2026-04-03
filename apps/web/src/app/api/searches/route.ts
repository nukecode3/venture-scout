import { NextResponse } from "next/server";

// In-memory store for demo. Replace with a database in production.
const savedSearches: Map<string, { id: string; name: string; query: string; createdAt: string; messageCount: number }> = new Map();

export async function GET() {
  return NextResponse.json(Array.from(savedSearches.values()));
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    name: string;
    query: string;
    messageCount: number;
  };

  const id = crypto.randomUUID();
  const search = {
    id,
    name: body.name,
    query: body.query,
    createdAt: new Date().toISOString(),
    messageCount: body.messageCount,
  };

  savedSearches.set(id, search);
  return NextResponse.json(search, { status: 201 });
}
