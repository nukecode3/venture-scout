import { readFileSync, writeFileSync, existsSync } from "fs";
import { randomUUID } from "crypto";
import type { Founder, FundingRound } from "../types/startup";

// --- JSON file-based database (no native deps needed) ---

const DEFAULT_DB_PATH = "./venture-scout-data.json";

export interface CompanyRow {
  id: string;
  name: string;
  domain: string | null;
  description: string | null;
  vertical: string | null;
  stage: string | null;
  location: string | null;
  founded_year: number | null;
  employee_count: number | null;
  source: string;
  source_url: string | null;
  batch: string | null;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface FounderRow {
  id: string;
  company_id: string;
  name: string;
  role: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  twitter_url: string | null;
  bio: string | null;
  previous_companies: string | null;
  education: string | null;
}

export interface FundingRoundRow {
  id: string;
  company_id: string;
  date: string | null;
  stage: string;
  amount_usd: number | null;
  investors: string | null;
  lead_investor: string | null;
  source: string | null;
}

export interface PortfolioMapping {
  id: string;
  company_id: string;
  firm: string;
  invested_stage: string | null;
  invested_date: string | null;
  source_url: string | null;
}

export interface ScrapeLog {
  id: string;
  source: string;
  status: string;
  companies_found: number;
  companies_new: number;
  error: string | null;
  completed_at: string;
}

export interface DatabaseData {
  companies: CompanyRow[];
  founders: FounderRow[];
  funding_rounds: FundingRoundRow[];
  portfolio_mappings: PortfolioMapping[];
  scrape_logs: ScrapeLog[];
}

let dbData: DatabaseData | null = null;
let dbPath = DEFAULT_DB_PATH;

function emptyDb(): DatabaseData {
  return {
    companies: [],
    founders: [],
    funding_rounds: [],
    portfolio_mappings: [],
    scrape_logs: [],
  };
}

export function getDb(path?: string): DatabaseData {
  if (path) dbPath = path;
  if (!dbData) {
    if (existsSync(dbPath)) {
      try {
        dbData = JSON.parse(readFileSync(dbPath, "utf-8")) as DatabaseData;
      } catch {
        dbData = emptyDb();
      }
    } else {
      dbData = emptyDb();
    }
  }
  return dbData;
}

export function saveDb(): void {
  if (dbData) {
    writeFileSync(dbPath, JSON.stringify(dbData, null, 2));
  }
}

export function closeDb(): void {
  saveDb();
  dbData = null;
}

// --- Companies ---

export function upsertCompany(
  db: DatabaseData,
  company: Partial<CompanyRow> & { name: string; source: string },
): string {
  // Check if exists by domain or name+source
  let existing: CompanyRow | undefined;
  if (company.domain) {
    existing = db.companies.find((c) => c.domain === company.domain);
  }
  if (!existing) {
    existing = db.companies.find(
      (c) => c.name.toLowerCase() === company.name.toLowerCase() && c.source === company.source
    );
  }

  if (existing) {
    if (company.description && !existing.description) existing.description = company.description;
    if (company.vertical && !existing.vertical) existing.vertical = company.vertical;
    if (company.stage && !existing.stage) existing.stage = company.stage;
    if (company.location && !existing.location) existing.location = company.location;
    if (company.founded_year && !existing.founded_year) existing.founded_year = company.founded_year;
    if (company.employee_count && !existing.employee_count) existing.employee_count = company.employee_count;
    if (company.source_url && !existing.source_url) existing.source_url = company.source_url;
    if (company.batch && !existing.batch) existing.batch = company.batch;
    if (company.logo_url && !existing.logo_url) existing.logo_url = company.logo_url;
    existing.updated_at = new Date().toISOString();
    saveDb();
    return existing.id;
  }

  const id = company.id || randomUUID();
  const row: CompanyRow = {
    id,
    name: company.name,
    domain: company.domain || null,
    description: company.description || null,
    vertical: company.vertical || null,
    stage: company.stage || null,
    location: company.location || null,
    founded_year: company.founded_year || null,
    employee_count: company.employee_count || null,
    source: company.source,
    source_url: company.source_url || null,
    batch: company.batch || null,
    logo_url: company.logo_url || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  db.companies.push(row);
  saveDb();
  return id;
}

export function insertFounder(
  db: DatabaseData,
  companyId: string,
  founder: Partial<Founder> & { name: string },
): string {
  const existing = db.founders.find(
    (f) => f.company_id === companyId && f.name.toLowerCase() === founder.name.toLowerCase()
  );
  if (existing) return existing.id;

  const id = randomUUID();
  db.founders.push({
    id,
    company_id: companyId,
    name: founder.name,
    role: founder.role || null,
    linkedin_url: founder.linkedinUrl || null,
    github_url: null,
    twitter_url: null,
    bio: null,
    previous_companies: founder.previousCompanies ? JSON.stringify(founder.previousCompanies) : null,
    education: founder.education ? JSON.stringify(founder.education) : null,
  });
  saveDb();
  return id;
}

export function insertFundingRound(
  db: DatabaseData,
  companyId: string,
  round: Partial<FundingRound> & { stage: string },
): string {
  const existing = db.funding_rounds.find(
    (r) => r.company_id === companyId && r.stage === round.stage && r.date === (round.date || null)
  );
  if (existing) return existing.id;

  const id = randomUUID();
  db.funding_rounds.push({
    id,
    company_id: companyId,
    date: round.date || null,
    stage: round.stage,
    amount_usd: round.amountUsd || null,
    investors: round.investors ? JSON.stringify(round.investors) : null,
    lead_investor: round.leadInvestor || null,
    source: null,
  });
  saveDb();
  return id;
}

export function insertPortfolioMapping(
  db: DatabaseData,
  companyId: string,
  firm: string,
  stage?: string,
  date?: string,
  sourceUrl?: string,
): void {
  const existing = db.portfolio_mappings.find(
    (p) => p.company_id === companyId && p.firm === firm
  );
  if (existing) return;

  db.portfolio_mappings.push({
    id: randomUUID(),
    company_id: companyId,
    firm,
    invested_stage: stage || null,
    invested_date: date || null,
    source_url: sourceUrl || null,
  });
  saveDb();
}

export function logScrape(
  db: DatabaseData,
  source: string,
  status: "success" | "error",
  companiesFound: number,
  companiesNew: number,
  error?: string,
): void {
  db.scrape_logs.push({
    id: randomUUID(),
    source,
    status,
    companies_found: companiesFound,
    companies_new: companiesNew,
    error: error || null,
    completed_at: new Date().toISOString(),
  });
  saveDb();
}

// --- Query helpers ---

export function getAllCompanies(db: DatabaseData, limit = 100, offset = 0): CompanyRow[] {
  return db.companies
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(offset, offset + limit);
}

export function searchCompanies(
  db: DatabaseData,
  query: string,
  vertical?: string,
  stage?: string,
): CompanyRow[] {
  const q = query.toLowerCase();
  return db.companies
    .filter((c) => {
      const matchesQuery =
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q);
      const matchesVertical = !vertical || (c.vertical || "").toLowerCase().includes(vertical.toLowerCase());
      const matchesStage = !stage || c.stage === stage;
      return matchesQuery && matchesVertical && matchesStage;
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 100);
}

export function getCompanyWithDetails(db: DatabaseData, companyId: string) {
  const company = db.companies.find((c) => c.id === companyId);
  if (!company) return null;

  return {
    ...company,
    founders: db.founders.filter((f) => f.company_id === companyId),
    funding_rounds: db.funding_rounds
      .filter((r) => r.company_id === companyId)
      .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    portfolio_mappings: db.portfolio_mappings.filter((p) => p.company_id === companyId),
  };
}

export function getStats(db: DatabaseData) {
  const bySource: Record<string, number> = {};
  const byStage: Record<string, number> = {};

  for (const c of db.companies) {
    bySource[c.source] = (bySource[c.source] || 0) + 1;
    if (c.stage) byStage[c.stage] = (byStage[c.stage] || 0) + 1;
  }

  return {
    companies: db.companies.length,
    founders: db.founders.length,
    rounds: db.funding_rounds.length,
    bySource: Object.entries(bySource).map(([source, count]) => ({ source, count })),
    byStage: Object.entries(byStage).map(([stage, count]) => ({ stage, count })),
    lastScrape: db.scrape_logs.length > 0
      ? db.scrape_logs[db.scrape_logs.length - 1]
      : null,
  };
}
