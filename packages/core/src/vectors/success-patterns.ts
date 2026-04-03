import { addBatchToStore, searchSimilar } from "./vector-store";
import type { DatabaseData, CompanyRow } from "../db/database";

// Index successful YC companies as "success patterns"
export async function indexSuccessPatterns(
  db: DatabaseData,
  options: {
    voyageApiKey?: string;
  } = {},
): Promise<{ indexed: number }> {
  // Get all YC companies that are likely successful
  // (top companies, or companies with significant funding)
  const successfulCompanies = db.companies.filter((c) => {
    return c.source === "yc" && c.description && c.description.length > 50;
  });

  const items = successfulCompanies.map((company) => ({
    text: buildCompanyText(company),
    category: "yc-success",
    metadata: {
      title: company.name,
      company_id: company.id,
      batch: company.batch,
      vertical: company.vertical,
      stage: company.stage,
      location: company.location,
      founded_year: company.founded_year,
    },
  }));

  const indexed = await addBatchToStore(items, options.voyageApiKey);
  return { indexed };
}

// Index a16z/Sequoia portfolio companies
export async function indexPortfolioPatterns(
  db: DatabaseData,
  options: {
    voyageApiKey?: string;
  } = {},
): Promise<{ indexed: number }> {
  const portfolioCompanies = db.companies.filter((c) => {
    return (c.source === "a16z" || c.source === "sequoia") && c.description;
  });

  const items = portfolioCompanies.map((company) => ({
    text: buildCompanyText(company),
    category: "portfolio-success",
    metadata: {
      title: company.name,
      company_id: company.id,
      source: company.source,
      vertical: company.vertical,
    },
  }));

  const indexed = await addBatchToStore(items, options.voyageApiKey);
  return { indexed };
}

// Find which successful companies a new startup most resembles
export async function findSimilarSuccesses(
  startupDescription: string,
  options: {
    category?: "yc-success" | "portfolio-success";
    topK?: number;
    voyageApiKey?: string;
  } = {},
): Promise<Array<{
  companyName: string;
  similarity: number;
  batch?: string;
  vertical?: string;
  source?: string;
}>> {
  const results = await searchSimilar(startupDescription, {
    category: options.category,
    topK: options.topK || 5,
    apiKey: options.voyageApiKey,
  });

  return results.map((r) => ({
    companyName: r.metadata.title as string,
    similarity: Math.round(r.score * 100) / 100,
    batch: r.metadata.batch as string | undefined,
    vertical: r.metadata.vertical as string | undefined,
    source: r.metadata.source as string | undefined,
  }));
}

// Find which PG essays best match a startup's description
export async function findPGPatterns(
  startupDescription: string,
  options: {
    topK?: number;
    voyageApiKey?: string;
  } = {},
): Promise<Array<{
  essayTitle: string;
  relevance: number;
  url: string;
  excerpt: string;
}>> {
  const results = await searchSimilar(startupDescription, {
    category: "pg-essay",
    topK: options.topK || 5,
    apiKey: options.voyageApiKey,
  });

  // Group by essay title (multiple chunks from same essay)
  const byEssay = new Map<string, { score: number; url: string; text: string }>();
  for (const r of results) {
    const title = r.metadata.title as string;
    const existing = byEssay.get(title);
    if (!existing || r.score > existing.score) {
      byEssay.set(title, {
        score: r.score,
        url: r.metadata.url as string,
        text: r.text,
      });
    }
  }

  return Array.from(byEssay.entries())
    .map(([title, data]) => ({
      essayTitle: title,
      relevance: Math.round(data.score * 100) / 100,
      url: data.url,
      excerpt: data.text.slice(0, 200) + "...",
    }))
    .sort((a, b) => b.relevance - a.relevance);
}

function buildCompanyText(company: CompanyRow): string {
  const parts = [company.name];
  if (company.description) parts.push(company.description);
  if (company.vertical) parts.push(`Vertical: ${company.vertical}`);
  if (company.stage) parts.push(`Stage: ${company.stage}`);
  if (company.location) parts.push(`Location: ${company.location}`);
  if (company.batch) parts.push(`YC Batch: ${company.batch}`);
  return parts.join(". ");
}
