import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import type { DocumentStore } from "@/types/document";

const STORE_PATH = path.join(process.cwd(), "documents-store.json");

function getStore(): DocumentStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      return JSON.parse(fs.readFileSync(STORE_PATH, "utf-8"));
    }
  } catch {
    // fall through
  }
  return { documents: [] };
}

function saveStore(store: DocumentStore) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const store = getStore();
  const doc = store.documents.find((d) => d.id === params.id);
  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(doc);
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } },
) {
  const updates = await request.json();
  const store = getStore();
  const idx = store.documents.findIndex((d) => d.id === params.id);
  if (idx === -1) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  store.documents[idx] = { ...store.documents[idx], ...updates };
  saveStore(store);
  return NextResponse.json(store.documents[idx]);
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const store = getStore();
  store.documents = store.documents.filter((d) => d.id !== params.id);
  saveStore(store);
  return NextResponse.json({ ok: true });
}
