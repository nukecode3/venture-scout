import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import {
  getDb,
  upsertCompany,
  insertFounder,
  insertFundingRound,
  saveDb,
} from "@venture-scout/core";
import type { DocumentStore, DeepResearch } from "@/types/document";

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

export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });
  }

  const store = getStore();
  const idx = store.documents.findIndex((d) => d.id === params.id);
  if (idx === -1) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const doc = store.documents[idx];

  try {
    const client = new Anthropic({ apiKey });

    // Use Claude with web search to do deep, sourced research
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 16000,
      tools: [
        {
          type: "web_search_20250305",
          name: "web_search",
          max_uses: 15,
        },
      ],
      messages: [
        {
          role: "user",
          content: `You are a top-tier venture capital research analyst. I need you to do DEEP market research based on this document.

DOCUMENT TITLE: ${doc.title}
DOCUMENT CONTENT:
${doc.rawText.slice(0, 10000)}

YOUR MISSION:
1. First, determine what type of document this is:
   - "startup" = a pitch deck or info about a specific company
   - "thesis" = an investment thesis about a sector/trend
   - "industry" = a report about an industry or market
   - "report" = a general research report

2. Search the web to find REAL, CURRENT data for:

   a) TAM (Total Addressable Market):
      - Search for the specific market size from analyst reports (Gartner, McKinsey, Grand View Research, Statista, CB Insights, PitchBook, etc.)
      - Provide the exact figure with the source name, year, and URL
      - Cross-reference with at least 2 sources if possible

   b) Market Growth Rate (CAGR):
      - Find the CAGR from real market research reports
      - Cross-reference with multiple sources
      - Note any discrepancies between sources

   c) Top Startups in This Space:
      - Search for the HOTTEST startups across pre-seed, seed, Series A, Series B stages
      - Find at least 8-12 real startups with actual funding data
      - Include their latest funding round, amount, key investors
      - Explain WHY each is relevant to the thesis/industry
      - Prioritize recent funding announcements (last 12-18 months)

   d) Competitive Landscape:
      - Find major players (both startups and incumbents)
      - Real funding data and differentiators

   e) Key trends, risks, and opportunities with supporting evidence

3. IMPORTANT: Every data point needs to be traceable. Include the source URL for TAM, growth rate, and startup data.

After doing your web research, return your findings as a single JSON object with this EXACT structure:

{
  "documentType": "startup|thesis|industry|report",
  "industry": "The specific industry/vertical",
  "tam": {
    "value": "e.g. $45.2 billion (2024), projected $128.5 billion by 2030",
    "sources": [{"name": "Grand View Research", "url": "https://...", "year": "2024"}, {"name": "Gartner", "url": "https://...", "year": "2023"}],
    "confidence": "high|medium|low",
    "note": "Any clarification about the TAM scope"
  },
  "growthRate": {
    "value": "e.g. CAGR of 23.4% (2024-2030)",
    "sources": [{"name": "Source 1", "url": "...", "year": "..."}, {"name": "Source 2", "url": "...", "year": "..."}],
    "confidence": "high|medium|low",
    "note": "Any discrepancies between sources"
  },
  "marketSummary": "2-3 sentence market thesis based on your research",
  "competitors": [
    {"name": "Company", "funding": "$50M Series B", "stage": "growth", "differentiator": "...", "url": "https://..."}
  ],
  "discoveredStartups": [
    {
      "name": "Startup Name",
      "oneLiner": "What they do in one sentence",
      "stage": "seed|series-a|series-b|pre-seed",
      "funding": "$5M Seed (Jan 2024)",
      "vertical": "specific sub-vertical",
      "location": "City, Country",
      "founded": "2023",
      "whyRelevant": "Why this startup fits the thesis",
      "url": "https://...",
      "investors": ["Sequoia", "a16z"]
    }
  ],
  "trends": ["Trend 1 with specifics", "Trend 2 with specifics"],
  "risks": ["Risk 1 with context", "Risk 2 with context"],
  "opportunities": ["Opportunity 1", "Opportunity 2"],
  "sources": [{"title": "Article title", "url": "https://...", "snippet": "Key excerpt"}]
}

Find at least 8 startups. Be specific with ALL numbers — no placeholders or estimates without sources. Return ONLY the JSON after your research.`,
        },
      ],
    });

    // Extract the final text response (after all tool uses)
    let resultText = "";
    for (const block of response.content) {
      if (block.type === "text") {
        resultText += block.text;
      }
    }

    // Parse the JSON from the response
    let research: DeepResearch | null = null;
    try {
      const jsonMatch = resultText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        research = JSON.parse(jsonMatch[0]) as DeepResearch;
      }
    } catch (err) {
      console.error("Failed to parse research JSON:", err);
      console.error("Raw text:", resultText.slice(0, 500));
    }

    if (!research) {
      return NextResponse.json(
        { error: "Failed to generate research. The AI did not return valid results." },
        { status: 500 },
      );
    }

    // Ingest discovered startups + competitors into the data farm
    let companiesIngested = 0;
    try {
      const DB_PATH = path.join(process.cwd(), "venture-scout-data.json");
      const db = getDb(DB_PATH);

      // Ingest discovered startups
      for (const startup of research.discoveredStartups || []) {
        if (!startup.name) continue;

        let foundedYear: number | null = null;
        if (startup.founded) {
          const yr = parseInt(startup.founded);
          if (!isNaN(yr) && yr > 1900 && yr < 2100) foundedYear = yr;
        }

        let amountUsd: number | null = null;
        if (startup.funding) {
          const match = startup.funding.match(/\$?([\d.]+)\s*(M|B|K|million|billion)/i);
          if (match) {
            const num = parseFloat(match[1]);
            const unit = match[2].toLowerCase();
            if (unit === "b" || unit === "billion") amountUsd = num * 1_000_000_000;
            else if (unit === "m" || unit === "million") amountUsd = num * 1_000_000;
            else if (unit === "k") amountUsd = num * 1_000;
          }
        }

        const companyId = upsertCompany(db, {
          name: startup.name,
          description: startup.oneLiner || null,
          vertical: startup.vertical || research.industry || null,
          stage: startup.stage || null,
          location: startup.location || null,
          founded_year: foundedYear,
          source: `research:${doc.title}`,
          source_url: startup.url || null,
        });

        if (startup.stage) {
          insertFundingRound(db, companyId, {
            stage: startup.stage,
            amountUsd: amountUsd || undefined,
            investors: startup.investors,
            leadInvestor: startup.investors?.[0],
          });
        }

        companiesIngested++;
      }

      // Ingest competitors too
      for (const comp of research.competitors || []) {
        if (!comp.name) continue;

        upsertCompany(db, {
          name: comp.name,
          description: comp.differentiator || null,
          vertical: research.industry || null,
          stage: comp.stage || null,
          source: `research:${doc.title}`,
          source_url: comp.url || null,
        });
        companiesIngested++;
      }

      saveDb();
    } catch (err) {
      console.error("Failed to ingest research companies:", err);
    }

    store.documents[idx] = {
      ...doc,
      research,
      status: "analyzed",
      companiesIngested: (doc.companiesIngested || 0) + companiesIngested,
    };
    saveStore(store);

    return NextResponse.json(store.documents[idx]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Analysis error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
