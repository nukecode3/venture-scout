import { NextResponse } from "next/server";
import path from "path";
import {
  getDb,
  upsertCompany,
  insertFounder,
  insertFundingRound,
  saveDb,
} from "@venture-scout/core";

const DB_PATH = path.join(process.cwd(), "venture-scout-data.json");

interface IngestCompany {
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
  url?: string;
  source: string;
}

export async function POST(request: Request) {
  const { companies } = (await request.json()) as { companies: IngestCompany[] };

  if (!companies || !Array.isArray(companies)) {
    return NextResponse.json({ error: "companies array required" }, { status: 400 });
  }

  const db = getDb(DB_PATH);
  const results: Array<{ name: string; companyId: string; isNew: boolean }> = [];

  for (const company of companies) {
    const existingCount = db.companies.length;

    // Parse founded year
    let foundedYear: number | null = null;
    if (company.founded) {
      const parsed = parseInt(company.founded);
      if (!isNaN(parsed) && parsed > 1900 && parsed < 2100) {
        foundedYear = parsed;
      }
    }

    // Parse funding amount from string like "$5M Seed"
    let fundingAmountUsd: number | null = company.fundingAmount || null;
    if (!fundingAmountUsd && company.funding) {
      const match = company.funding.match(/\$?([\d.]+)\s*(M|B|K|million|billion)/i);
      if (match) {
        const num = parseFloat(match[1]);
        const unit = match[2].toLowerCase();
        if (unit === "b" || unit === "billion") fundingAmountUsd = num * 1_000_000_000;
        else if (unit === "m" || unit === "million") fundingAmountUsd = num * 1_000_000;
        else if (unit === "k") fundingAmountUsd = num * 1_000;
      }
    }

    const companyId = upsertCompany(db, {
      name: company.name,
      description: company.description || null,
      vertical: company.vertical || null,
      stage: company.stage || null,
      location: company.location || null,
      founded_year: foundedYear,
      source: company.source,
      source_url: company.url || null,
    });

    const isNew = db.companies.length > existingCount;

    // Insert founders
    if (company.founders) {
      for (const founder of company.founders) {
        insertFounder(db, companyId, {
          name: founder.name,
          role: founder.role || undefined,
        });
      }
    }

    // Insert funding round
    if (company.stage && (fundingAmountUsd || company.funding)) {
      insertFundingRound(db, companyId, {
        stage: company.stage,
        amountUsd: fundingAmountUsd || undefined,
        investors: company.investors || undefined,
        leadInvestor: company.investors?.[0] || undefined,
      });
    }

    results.push({ name: company.name, companyId, isNew });
  }

  saveDb();

  return NextResponse.json({
    ingested: results.length,
    new: results.filter((r) => r.isNew).length,
    updated: results.filter((r) => !r.isNew).length,
    companies: results,
  });
}
