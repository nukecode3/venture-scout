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
import type { ParsedDocument, DocumentStore, ContentBlock } from "@/types/document";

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

export async function GET() {
  const store = getStore();
  return NextResponse.json(store.documents);
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  let rawText = "";

  // Parse based on file type
  if (file.name.endsWith(".pdf")) {
    try {
      const pdfParse = (await import("pdf-parse")).default;
      const pdfData = await pdfParse(buffer);
      rawText = pdfData.text;
    } catch (err) {
      console.error("PDF parse error:", err);
      return NextResponse.json(
        { error: "Failed to parse PDF" },
        { status: 500 },
      );
    }
  } else if (file.name.endsWith(".docx")) {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value;
    } catch (err) {
      console.error("DOCX parse error:", err);
      return NextResponse.json(
        { error: "Failed to parse DOCX" },
        { status: 500 },
      );
    }
  } else {
    // txt, md, etc
    rawText = buffer.toString("utf-8");
  }

  if (!rawText.trim()) {
    return NextResponse.json(
      { error: "No text could be extracted from the file" },
      { status: 400 },
    );
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not set" }, { status: 500 });
  }

  const client = new Anthropic({ apiKey });

  // AI Agent: Read the document and dynamically create a Notion-style page
  const agentResponse = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `You are a document intelligence agent. Read this document and create a beautiful, structured Notion-style page from its contents.

DOCUMENT TEXT:
${rawText.slice(0, 12000)}

Your job: Analyze what this document is about (pitch deck, research paper, thesis, memo, report, etc.) and create the BEST possible structured representation using dynamic content blocks.

Return JSON with this structure:
{
  "title": "Main title for the page",
  "subtitle": "A subtitle or tagline",
  "emoji": "A single relevant emoji for the page icon",
  "coverColor": "One of: from-blue-600 to-purple-600, from-emerald-500 to-teal-600, from-orange-500 to-red-600, from-violet-600 to-indigo-600, from-pink-500 to-rose-600, from-cyan-500 to-blue-600",
  "blocks": [
    // Use ANY combination of these block types — pick what fits the content best:

    // Heading: section headers
    {"type": "heading", "content": "Section Title", "icon": "emoji"},

    // Paragraph: rich text content
    {"type": "paragraph", "content": "Text content with key insights..."},

    // Callout: highlighted important info (use for key findings, warnings, summaries)
    {"type": "callout", "icon": "emoji", "title": "Callout Title", "content": "Important text", "color": "blue|green|amber|red|purple|pink"},

    // Stat grid: key numbers/metrics in a grid
    {"type": "stat_grid", "stats": [{"label": "Metric Name", "value": "$1.2M", "detail": "optional context"}]},

    // Table: structured data
    {"type": "table", "title": "Table Title", "rows": [{"Column1": "val", "Column2": "val"}]},

    // List: bullet points
    {"type": "list", "title": "List Title", "icon": "emoji", "items": ["item 1", "item 2"]},

    // Team grid: people/founders
    {"type": "team_grid", "people": [{"name": "Name", "role": "Title", "detail": "Background info"}]},

    // Tag list: categories, keywords, topics
    {"type": "tag_list", "title": "Tags Title", "tags": [{"text": "Tag", "color": "blue|green|amber|red|purple|pink"}]},

    // Quote: notable quotes from the document
    {"type": "quote", "content": "Quote text", "title": "Attribution"},

    // Timeline: chronological events
    {"type": "timeline", "title": "Timeline Title", "events": [{"date": "2024", "title": "Event", "detail": "What happened"}]},

    // Divider: visual separator
    {"type": "divider"}
  ]
}

IMPORTANT RULES:
- Read the ENTIRE document carefully. Extract ALL meaningful information.
- Be creative with how you structure it. Different documents need different layouts.
- For a pitch deck: focus on company overview, problem/solution, market, team, traction, financials, the ask.
- For a research paper: focus on abstract, methodology, findings, conclusions, references.
- For an investment thesis: focus on thesis statement, market analysis, criteria, examples.
- For any document: identify the key themes and create the most readable, beautiful layout.
- Use callouts for the most important takeaways.
- Use stat_grid for any numbers or metrics.
- Use tables for comparative data.
- Generate 8-15 blocks for a comprehensive view.
- Make the content rich and detailed — extract real data from the document, don't just summarize with "Not specified".
- Every block needs a unique "id" field (like "blk_1", "blk_2", etc.)

ALSO: If the document mentions ANY companies, startups, or organizations, extract them into an "extractedCompanies" array:
{
  "extractedCompanies": [
    {
      "name": "Company Name",
      "description": "What they do",
      "vertical": "Industry",
      "stage": "seed|pre-seed|series-a|series-b|growth",
      "location": "City, Country",
      "founded": "2023",
      "funding": "$5M Seed Round",
      "fundingAmount": 5000000,
      "investors": ["Sequoia", "a16z"],
      "founders": [{"name": "Jane Doe", "role": "CEO", "background": "Ex-Google"}]
    }
  ]
}

Extract EVERY company mentioned — even if only partially described. Fill in what you can from the document text.

Return ONLY valid JSON.`,
      },
    ],
  });

  const responseText =
    agentResponse.content[0].type === "text"
      ? agentResponse.content[0].text
      : "";

  interface ExtractedCompany {
    name: string;
    description?: string;
    vertical?: string;
    stage?: string;
    location?: string;
    founded?: string;
    funding?: string;
    fundingAmount?: number;
    investors?: string[];
    founders?: Array<{ name: string; role?: string; background?: string }>;
  }

  let parsed: {
    title?: string;
    subtitle?: string;
    emoji?: string;
    coverColor?: string;
    blocks?: ContentBlock[];
    extractedCompanies?: ExtractedCompany[];
  } = {};

  try {
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
    }
  } catch (err) {
    console.error("Failed to parse AI response:", err);
  }

  // Ensure blocks have IDs
  const blocks = (parsed.blocks || []).map((b, i) => ({
    ...b,
    id: b.id || `blk_${i + 1}`,
  }));

  // Ingest extracted companies into the data farm
  let companiesIngested = 0;
  if (parsed.extractedCompanies && parsed.extractedCompanies.length > 0) {
    try {
      const DB_PATH = path.join(process.cwd(), "venture-scout-data.json");
      const db = getDb(DB_PATH);

      for (const company of parsed.extractedCompanies) {
        if (!company.name) continue;

        let foundedYear: number | null = null;
        if (company.founded) {
          const yr = parseInt(company.founded);
          if (!isNaN(yr) && yr > 1900 && yr < 2100) foundedYear = yr;
        }

        // Parse funding amount
        let amountUsd: number | null = company.fundingAmount || null;
        if (!amountUsd && company.funding) {
          const match = company.funding.match(/\$?([\d.]+)\s*(M|B|K|million|billion)/i);
          if (match) {
            const num = parseFloat(match[1]);
            const unit = match[2].toLowerCase();
            if (unit === "b" || unit === "billion") amountUsd = num * 1_000_000_000;
            else if (unit === "m" || unit === "million") amountUsd = num * 1_000_000;
            else if (unit === "k") amountUsd = num * 1_000;
          }
        }

        const companyId = upsertCompany(db, {
          name: company.name,
          description: company.description || null,
          vertical: company.vertical || null,
          stage: company.stage || null,
          location: company.location || null,
          founded_year: foundedYear,
          source: `document:${file.name}`,
          source_url: null,
        });

        if (company.founders) {
          for (const f of company.founders) {
            insertFounder(db, companyId, { name: f.name, role: f.role });
          }
        }

        if (company.stage && (amountUsd || company.funding)) {
          insertFundingRound(db, companyId, {
            stage: company.stage,
            amountUsd: amountUsd || undefined,
            investors: company.investors,
            leadInvestor: company.investors?.[0],
          });
        }

        companiesIngested++;
      }

      saveDb();
    } catch (err) {
      console.error("Failed to ingest companies:", err);
    }
  }

  const doc: ParsedDocument = {
    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    fileName: file.name,
    uploadedAt: new Date().toISOString(),
    title: parsed.title || file.name.replace(/\.[^.]+$/, ""),
    subtitle: parsed.subtitle || "",
    emoji: parsed.emoji || "📄",
    coverColor: parsed.coverColor || "from-blue-600 to-purple-600",
    blocks,
    rawText: rawText.slice(0, 20000),
    notes: "",
    research: null,
    status: "ready",
    companiesIngested,
  };

  const store = getStore();
  store.documents.push(doc);
  saveStore(store);

  return NextResponse.json(doc);
}
