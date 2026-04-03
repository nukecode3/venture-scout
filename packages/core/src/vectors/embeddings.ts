// Embeddings via Voyage AI (Anthropic's recommended embedding provider)
// Falls back to a simple TF-IDF-like approach if no API key

const VOYAGE_API_BASE = "https://api.voyageai.com/v1";

export async function getEmbeddings(
  texts: string[],
  apiKey?: string,
): Promise<number[][]> {
  if (apiKey) {
    return getVoyageEmbeddings(texts, apiKey);
  }
  // Fallback: local bag-of-words embeddings (no API needed)
  return texts.map((t) => localEmbedding(t));
}

export async function getEmbedding(
  text: string,
  apiKey?: string,
): Promise<number[]> {
  const results = await getEmbeddings([text], apiKey);
  return results[0];
}

async function getVoyageEmbeddings(
  texts: string[],
  apiKey: string,
): Promise<number[][]> {
  // Batch in groups of 128 (Voyage limit)
  const batchSize = 128;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    const response = await fetch(`${VOYAGE_API_BASE}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        input: batch,
        model: "voyage-3-lite",
      }),
    });

    if (!response.ok) {
      throw new Error(`Voyage API error: ${response.status}`);
    }

    const data = (await response.json()) as {
      data: Array<{ embedding: number[] }>;
    };

    allEmbeddings.push(...data.data.map((d) => d.embedding));
  }

  return allEmbeddings;
}

// Simple local embedding: hashed bag of trigrams, 256 dimensions
// Not great quality but works offline with zero dependencies
function localEmbedding(text: string): number[] {
  const dim = 256;
  const vec = new Float64Array(dim);
  const lower = text.toLowerCase().replace(/[^a-z0-9\s]/g, "");
  const words = lower.split(/\s+/).filter(Boolean);

  // Trigram hashing
  for (const word of words) {
    for (let i = 0; i <= word.length - 3; i++) {
      const trigram = word.slice(i, i + 3);
      const hash = simpleHash(trigram) % dim;
      vec[hash] += 1;
    }
    // Also hash whole words
    const wordHash = simpleHash(word) % dim;
    vec[wordHash] += 2;
  }

  // Normalize to unit vector
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return Array.from(vec.map((v) => v / norm));
}

function simpleHash(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) & 0x7fffffff;
  }
  return hash;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
