"use client";

import { useState, useEffect, useCallback } from "react";

interface CompanyRow {
  id: string;
  name: string;
  domain: string | null;
  description: string | null;
  vertical: string | null;
  stage: string | null;
  location: string | null;
  founded_year: number | null;
  source: string;
  source_url: string | null;
  created_at: string;
  updated_at: string;
}

interface CompanyDetail extends CompanyRow {
  founders: Array<{
    id: string;
    name: string;
    role: string | null;
    bio: string | null;
    linkedin_url: string | null;
    previous_companies: string | null;
    education: string | null;
  }>;
  funding_rounds: Array<{
    id: string;
    stage: string;
    amount_usd: number | null;
    date: string | null;
    investors: string | null;
    lead_investor: string | null;
  }>;
  portfolio_mappings: Array<{
    firm: string;
    invested_stage: string | null;
    invested_date: string | null;
  }>;
}

interface Stats {
  companies: number;
  founders: number;
  rounds: number;
  bySource: Array<{ source: string; count: number }>;
  byStage: Array<{ stage: string; count: number }>;
}

const STAGE_COLORS: Record<string, string> = {
  "pre-seed": "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  seed: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  "series-a": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  "series-b": "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  "series-c": "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  growth: "bg-red-500/10 text-red-600 dark:text-red-400",
};

function formatUsd(amount: number | null): string {
  if (!amount) return "—";
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`;
  return `$${amount}`;
}

export function DataFarmPage() {
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) {
        params.set("action", "search");
        params.set("q", search);
        if (stageFilter) params.set("stage", stageFilter);
        const res = await fetch(`/api/datafarm?${params}`);
        if (res.ok) {
          const data = await res.json();
          setCompanies(data);
        }
      } else {
        params.set("action", "list");
        params.set("limit", "200");
        const res = await fetch(`/api/datafarm?${params}`);
        if (res.ok) {
          const data = await res.json();
          setCompanies(data.companies);
          setStats(data.stats);
        }
      }
    } catch {
      // ignore
    }
    setLoading(false);
  }, [search, stageFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    fetch(`/api/datafarm?action=detail&id=${selectedId}`)
      .then((r) => r.json())
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [selectedId]);

  const filteredCompanies = stageFilter && !search
    ? companies.filter((c) => c.stage === stageFilter)
    : companies;

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Main list */}
      <div className={`${selectedId ? "w-1/2" : "flex-1"} flex flex-col border-r border-border`}>
        {/* Stats bar */}
        {stats && (
          <div className="px-6 py-4 border-b border-border bg-card">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-2xl font-bold">{stats.companies}</p>
                <p className="text-xs text-muted-foreground">Companies</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.founders}</p>
                <p className="text-xs text-muted-foreground">Founders</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.rounds}</p>
                <p className="text-xs text-muted-foreground">Funding Rounds</p>
              </div>
              <div className="flex-1" />
              <div className="flex flex-wrap gap-1.5">
                {stats.byStage.map((s) => (
                  <button
                    key={s.stage}
                    onClick={() => setStageFilter(stageFilter === s.stage ? "" : s.stage)}
                    className={`text-[10px] px-2 py-1 rounded-full font-medium transition-colors ${
                      stageFilter === s.stage
                        ? "bg-primary text-primary-foreground"
                        : STAGE_COLORS[s.stage] || "bg-accent text-muted-foreground"
                    }`}
                  >
                    {s.stage} ({s.count})
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="px-6 py-3 border-b border-border">
          <div className="relative">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies, verticals, descriptions..."
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* Company list */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-center">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <span className="text-2xl">&#128451;</span>
                </div>
                <p className="font-semibold mb-1">No companies yet</p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  Upload documents with company information or run deep research to populate the data farm.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filteredCompanies.map((company) => (
                <div
                  key={company.id}
                  onClick={() => setSelectedId(selectedId === company.id ? null : company.id)}
                  className={`px-6 py-4 cursor-pointer transition-colors hover:bg-accent/50 ${
                    selectedId === company.id ? "bg-primary/5 border-l-2 border-l-primary" : ""
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm truncate">{company.name}</p>
                        {company.stage && (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                              STAGE_COLORS[company.stage] || "bg-accent text-muted-foreground"
                            }`}
                          >
                            {company.stage}
                          </span>
                        )}
                      </div>
                      {company.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {company.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                        {company.vertical && <span>{company.vertical}</span>}
                        {company.location && (
                          <>
                            <span>&middot;</span>
                            <span>{company.location}</span>
                          </>
                        )}
                        {company.founded_year && (
                          <>
                            <span>&middot;</span>
                            <span>Est. {company.founded_year}</span>
                          </>
                        )}
                        <span>&middot;</span>
                        <span className="italic">{company.source}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Detail panel */}
      {selectedId && detail && (
        <div className="w-1/2 overflow-y-auto p-6">
          <div className="max-w-lg mx-auto space-y-6">
            {/* Company header */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-2xl font-bold">{detail.name}</h2>
                {detail.stage && (
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                      STAGE_COLORS[detail.stage] || "bg-accent text-muted-foreground"
                    }`}
                  >
                    {detail.stage}
                  </span>
                )}
              </div>
              {detail.description && (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {detail.description}
                </p>
              )}
              <div className="flex flex-wrap gap-3 mt-3 text-xs text-muted-foreground">
                {detail.vertical && (
                  <span className="px-2 py-1 rounded bg-accent">{detail.vertical}</span>
                )}
                {detail.location && (
                  <span className="px-2 py-1 rounded bg-accent">{detail.location}</span>
                )}
                {detail.founded_year && (
                  <span className="px-2 py-1 rounded bg-accent">
                    Founded {detail.founded_year}
                  </span>
                )}
                {detail.source_url && (
                  <a
                    href={detail.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 rounded bg-primary/10 text-primary hover:underline"
                  >
                    Website &#8599;
                  </a>
                )}
              </div>
            </div>

            {/* Founders */}
            {detail.founders.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Founders &amp; Team
                </p>
                <div className="space-y-3">
                  {detail.founders.map((f) => (
                    <div key={f.id} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                        {f.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {f.name}
                          {f.role && (
                            <span className="text-muted-foreground font-normal">
                              {" "}&middot; {f.role}
                            </span>
                          )}
                        </p>
                        {f.bio && (
                          <p className="text-xs text-muted-foreground mt-0.5">{f.bio}</p>
                        )}
                        {f.linkedin_url && (
                          <a
                            href={f.linkedin_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline"
                          >
                            LinkedIn &#8599;
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Funding Rounds */}
            {detail.funding_rounds.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                  Funding History
                </p>
                <div className="space-y-0">
                  {detail.funding_rounds.map((r, i) => (
                    <div key={r.id} className="flex gap-3 relative">
                      <div className="flex flex-col items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-primary shrink-0 mt-1.5" />
                        {i < detail.funding_rounds.length - 1 && (
                          <div className="w-px flex-1 bg-border my-1" />
                        )}
                      </div>
                      <div className="pb-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                              STAGE_COLORS[r.stage] || "bg-accent text-muted-foreground"
                            }`}
                          >
                            {r.stage}
                          </span>
                          <span className="text-sm font-bold">
                            {formatUsd(r.amount_usd)}
                          </span>
                          {r.date && (
                            <span className="text-xs text-muted-foreground">{r.date}</span>
                          )}
                        </div>
                        {r.lead_investor && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Lead: {r.lead_investor}
                          </p>
                        )}
                        {r.investors && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {(() => {
                              try {
                                const inv = JSON.parse(r.investors);
                                return Array.isArray(inv) ? inv.join(", ") : r.investors;
                              } catch {
                                return r.investors;
                              }
                            })()}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Source info */}
            <div className="text-xs text-muted-foreground">
              <p>Source: {detail.source}</p>
              <p>Added: {new Date(detail.created_at).toLocaleDateString()}</p>
              <p>Updated: {new Date(detail.updated_at).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      )}

      {/* Empty detail panel */}
      {selectedId && !detail && (
        <div className="w-1/2 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
