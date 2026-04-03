import { readFileSync, writeFileSync, existsSync } from "fs";
import { getEmbedding, cosineSimilarity } from "./embeddings";

export interface VectorEntry {
  id: string;
  text: string;
  embedding: number[];
  metadata: Record<string, unknown>;
  category: string; // "pg-essay", "yc-success", "founder-archetype"
}

export interface VectorStoreData {
  entries: VectorEntry[];
  version: number;
}

const DEFAULT_STORE_PATH = "./venture-scout-vectors.json";

let storeData: VectorStoreData | null = null;
let storePath = DEFAULT_STORE_PATH;

export function getVectorStore(path?: string): VectorStoreData {
  if (path) storePath = path;
  if (!storeData) {
    if (existsSync(storePath)) {
      try {
        storeData = JSON.parse(readFileSync(storePath, "utf-8")) as VectorStoreData;
      } catch {
        storeData = { entries: [], version: 1 };
      }
    } else {
      storeData = { entries: [], version: 1 };
    }
  }
  return storeData;
}

export function saveVectorStore(): void {
  if (storeData) {
    writeFileSync(storePath, JSON.stringify(storeData));
  }
}

export async function addToStore(
  text: string,
  category: string,
  metadata: Record<string, unknown>,
  apiKey?: string,
): Promise<string> {
  const store = getVectorStore();

  // Check for duplicate
  const existing = store.entries.find(
    (e) => e.category === category && e.metadata.title === metadata.title
  );
  if (existing) return existing.id;

  const embedding = await getEmbedding(text, apiKey);
  const id = crypto.randomUUID();

  store.entries.push({
    id,
    text: text.slice(0, 5000), // Store truncated text for reference
    embedding,
    metadata,
    category,
  });

  saveVectorStore();
  return id;
}

export async function addBatchToStore(
  items: Array<{ text: string; category: string; metadata: Record<string, unknown> }>,
  apiKey?: string,
): Promise<number> {
  let added = 0;
  for (const item of items) {
    await addToStore(item.text, item.category, item.metadata, apiKey);
    added++;
  }
  return added;
}

export async function searchSimilar(
  query: string,
  options: {
    category?: string;
    topK?: number;
    apiKey?: string;
  } = {},
): Promise<Array<VectorEntry & { score: number }>> {
  const store = getVectorStore();
  const topK = options.topK || 10;

  const queryEmbedding = await getEmbedding(query, options.apiKey);

  let entries = store.entries;
  if (options.category) {
    entries = entries.filter((e) => e.category === options.category);
  }

  const scored = entries.map((entry) => ({
    ...entry,
    score: cosineSimilarity(queryEmbedding, entry.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

export function getStoreStats(): {
  total: number;
  byCategory: Record<string, number>;
} {
  const store = getVectorStore();
  const byCategory: Record<string, number> = {};
  for (const entry of store.entries) {
    byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;
  }
  return { total: store.entries.length, byCategory };
}
