"use client";

import { useState } from "react";
import type {
  ParsedDocument,
  ContentBlock,
  DeepResearch,
  SourcedStat,
  DiscoveredStartup,
} from "@/types/document";

interface DocumentViewProps {
  document: ParsedDocument;
  analyzing: boolean;
  onAnalyze: (id: string) => Promise<void>;
  onUpdate: (id: string, updates: Partial<ParsedDocument>) => Promise<void>;
}

const COLOR_MAP: Record<string, { bg: string; border: string; text: string }> = {
  blue: { bg: "bg-blue-500/10", border: "border-blue-500/20", text: "text-blue-600 dark:text-blue-400" },
  green: { bg: "bg-emerald-500/10", border: "border-emerald-500/20", text: "text-emerald-600 dark:text-emerald-400" },
  amber: { bg: "bg-amber-500/10", border: "border-amber-500/20", text: "text-amber-600 dark:text-amber-400" },
  red: { bg: "bg-red-500/10", border: "border-red-500/20", text: "text-red-600 dark:text-red-400" },
  purple: { bg: "bg-purple-500/10", border: "border-purple-500/20", text: "text-purple-600 dark:text-purple-400" },
  pink: { bg: "bg-pink-500/10", border: "border-pink-500/20", text: "text-pink-600 dark:text-pink-400" },
};

function getColor(c?: string) {
  return COLOR_MAP[c || "blue"] || COLOR_MAP.blue;
}

/* ── Dynamic Block Renderer ── */

function BlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case "heading":
      return (
        <div className="flex items-center gap-2 pt-4 pb-1">
          {block.icon && <span className="text-xl">{block.icon}</span>}
          <h2 className="text-lg font-bold">{block.content}</h2>
        </div>
      );

    case "paragraph":
      return (
        <div className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
          {block.content}
        </div>
      );

    case "callout": {
      const c = getColor(block.color);
      return (
        <div className={`rounded-xl border ${c.border} ${c.bg} p-4 flex gap-3`}>
          {block.icon && <span className="text-xl shrink-0 mt-0.5">{block.icon}</span>}
          <div className="min-w-0">
            {block.title && <p className={`font-semibold text-sm mb-1 ${c.text}`}>{block.title}</p>}
            <p className="text-sm leading-relaxed">{block.content}</p>
          </div>
        </div>
      );
    }

    case "stat_grid":
      return (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {block.stats?.map((s, i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-4 hover:border-primary/30 transition-colors">
              <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
              <p className="text-lg font-bold">{s.value}</p>
              {s.detail && <p className="text-xs text-muted-foreground mt-1">{s.detail}</p>}
            </div>
          ))}
        </div>
      );

    case "table": {
      if (!block.rows || block.rows.length === 0) return null;
      const columns = Object.keys(block.rows[0]);
      return (
        <div className="rounded-xl border border-border overflow-hidden">
          {block.title && (
            <div className="px-4 py-2 bg-accent/50 border-b border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{block.title}</p>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-accent/30">
                  {columns.map((col) => (
                    <th key={col} className="text-left px-4 py-2.5 font-medium text-muted-foreground text-xs">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, i) => (
                  <tr key={i} className="border-t border-border hover:bg-accent/20 transition-colors">
                    {columns.map((col) => (
                      <td key={col} className="px-4 py-2.5">{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    case "list":
      return (
        <div className="rounded-xl border border-border bg-card p-4">
          {(block.title || block.icon) && (
            <div className="flex items-center gap-2 mb-3">
              {block.icon && <span className="text-base">{block.icon}</span>}
              {block.title && <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{block.title}</p>}
            </div>
          )}
          <ul className="space-y-2">
            {block.items?.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                <span className="text-primary mt-1 text-xs">&#9679;</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      );

    case "team_grid":
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {block.people?.map((p, i) => (
            <div key={i} className="rounded-xl border border-border bg-card p-4 flex items-start gap-3 hover:border-primary/30 transition-colors">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                {p.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
              </div>
              <div>
                <p className="font-semibold text-sm">{p.name}</p>
                <p className="text-xs text-primary/80 font-medium">{p.role}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{p.detail}</p>
              </div>
            </div>
          ))}
        </div>
      );

    case "tag_list":
      return (
        <div>
          {block.title && <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{block.title}</p>}
          <div className="flex flex-wrap gap-2">
            {block.tags?.map((tag, i) => {
              const c = getColor(tag.color);
              return (
                <span key={i} className={`text-xs px-3 py-1.5 rounded-full font-medium ${c.bg} ${c.text}`}>{tag.text}</span>
              );
            })}
          </div>
        </div>
      );

    case "quote":
      return (
        <div className="border-l-4 border-primary/40 pl-4 py-2">
          <p className="text-sm italic leading-relaxed text-foreground/80">&ldquo;{block.content}&rdquo;</p>
          {block.title && <p className="text-xs text-muted-foreground mt-2 font-medium">&mdash; {block.title}</p>}
        </div>
      );

    case "timeline":
      return (
        <div className="rounded-xl border border-border bg-card p-4">
          {block.title && <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">{block.title}</p>}
          <div className="space-y-0">
            {block.events?.map((evt, i) => (
              <div key={i} className="flex gap-3 relative">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary shrink-0 mt-1.5" />
                  {i < (block.events?.length ?? 0) - 1 && <div className="w-px flex-1 bg-border my-1" />}
                </div>
                <div className="pb-4">
                  <p className="text-xs text-primary font-semibold">{evt.date}</p>
                  <p className="text-sm font-medium">{evt.title}</p>
                  {evt.detail && <p className="text-xs text-muted-foreground mt-0.5">{evt.detail}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case "divider":
      return <hr className="border-border" />;

    default:
      return null;
  }
}

/* ── Sourced Stat Component ── */

function SourcedStatCard({ label, stat }: { label: string; stat: SourcedStat }) {
  const confidenceColor = {
    high: "text-emerald-500",
    medium: "text-amber-500",
    low: "text-red-400",
  }[stat.confidence];

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-xs text-muted-foreground mb-1.5">{label}</p>
      <p className="text-xl font-bold mb-3">{stat.value}</p>
      {stat.note && (
        <p className="text-xs text-muted-foreground mb-3 italic">{stat.note}</p>
      )}
      <div className="space-y-1.5">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
          Sources
          <span className={`${confidenceColor} font-bold`}>
            ({stat.confidence} confidence)
          </span>
        </p>
        {stat.sources.map((src, i) => (
          <div key={i} className="flex items-center gap-1.5 text-xs">
            <span className="text-primary">&#8226;</span>
            {src.url ? (
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline truncate"
              >
                {src.name}
              </a>
            ) : (
              <span>{src.name}</span>
            )}
            {src.year && <span className="text-muted-foreground">({src.year})</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Discovered Startup Card ── */

function StartupCard({ startup }: { startup: DiscoveredStartup }) {
  const stageColors: Record<string, string> = {
    "pre-seed": "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    seed: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    "series-a": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    "series-b": "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    "series-c": "bg-orange-500/10 text-orange-600 dark:text-orange-400",
    growth: "bg-red-500/10 text-red-600 dark:text-red-400",
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 hover:border-primary/30 transition-all hover:shadow-md">
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center gap-2">
            {startup.url ? (
              <a
                href={startup.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-sm hover:text-primary transition-colors"
              >
                {startup.name} &#8599;
              </a>
            ) : (
              <p className="font-semibold text-sm">{startup.name}</p>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                stageColors[startup.stage] || "bg-accent text-muted-foreground"
              }`}
            >
              {startup.stage}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">{startup.oneLiner}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
        <div>
          <p className="text-muted-foreground">Funding</p>
          <p className="font-medium">{startup.funding}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Location</p>
          <p className="font-medium">{startup.location}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Founded</p>
          <p className="font-medium">{startup.founded}</p>
        </div>
      </div>

      {startup.investors && startup.investors.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {startup.investors.map((inv, i) => (
            <span
              key={i}
              className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground"
            >
              {inv}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-border">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Why relevant: </span>
          {startup.whyRelevant}
        </p>
      </div>
    </div>
  );
}

/* ── Research Section ── */

function ResearchView({ research }: { research: DeepResearch }) {
  return (
    <div className="space-y-6 mt-8">
      {/* Section header */}
      <div className="flex items-center gap-2 pb-2 border-b border-border">
        <span className="text-2xl">&#128300;</span>
        <div>
          <h2 className="text-xl font-bold">AI Deep Research</h2>
          <p className="text-xs text-muted-foreground">
            Live web research &middot; {research.industry} &middot;{" "}
            {research.sources.length} sources analyzed
          </p>
        </div>
      </div>

      {/* Market thesis */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-5">
        <p className="text-xs font-semibold text-primary mb-2 uppercase tracking-wide">
          Market Thesis
        </p>
        <p className="text-sm leading-relaxed font-medium">{research.marketSummary}</p>
      </div>

      {/* TAM & Growth Rate - sourced */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SourcedStatCard label="Total Addressable Market (TAM)" stat={research.tam} />
        <SourcedStatCard label="Market Growth Rate" stat={research.growthRate} />
      </div>

      {/* Discovered startups */}
      {research.discoveredStartups.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">&#128640;</span>
            <h3 className="font-bold">
              Top Startups in {research.industry}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
              {research.discoveredStartups.length} found
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {research.discoveredStartups.map((s, i) => (
              <StartupCard key={i} startup={s} />
            ))}
          </div>
        </div>
      )}

      {/* Competitors */}
      {research.competitors.length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 bg-accent/50 border-b border-border flex items-center gap-2">
            <span>&#9876;&#65039;</span>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Competitive Landscape
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-accent/30">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Company</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Stage</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Funding</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Differentiator</th>
                </tr>
              </thead>
              <tbody>
                {research.competitors.map((c, i) => (
                  <tr key={i} className="border-t border-border hover:bg-accent/20 transition-colors">
                    <td className="px-4 py-2.5 font-medium">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
                          {c.name} &#8599;
                        </a>
                      ) : (
                        c.name
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.stage}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.funding}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.differentiator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trends, Opportunities, Risks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {research.trends.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <span>&#128200;</span>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Trends</p>
            </div>
            <ul className="space-y-2">
              {research.trends.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-blue-500 mt-0.5 shrink-0">&#8594;</span>
                  <span className="leading-relaxed">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {research.opportunities.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <span>&#10024;</span>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Opportunities</p>
            </div>
            <ul className="space-y-2">
              {research.opportunities.map((o, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-emerald-500 mt-0.5 shrink-0">&#10003;</span>
                  <span className="leading-relaxed">{o}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {research.risks.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <span>&#9888;&#65039;</span>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Risks</p>
            </div>
            <ul className="space-y-2">
              {research.risks.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-amber-500 mt-0.5 shrink-0">&#9679;</span>
                  <span className="leading-relaxed">{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Sources */}
      {research.sources.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 mb-3">
            <span>&#128279;</span>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Research Sources ({research.sources.length})
            </p>
          </div>
          <div className="space-y-2">
            {research.sources.map((src, i) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <span className="text-muted-foreground mt-0.5 shrink-0">{i + 1}.</span>
                <div className="min-w-0">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline font-medium"
                  >
                    {src.title}
                  </a>
                  {src.snippet && (
                    <p className="text-muted-foreground mt-0.5 leading-relaxed">
                      {src.snippet}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Main Document View ── */

export function DocumentView({
  document: doc,
  analyzing,
  onAnalyze,
  onUpdate,
}: DocumentViewProps) {
  const [notes, setNotes] = useState(doc.notes);
  const [savingNotes, setSavingNotes] = useState(false);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    await onUpdate(doc.id, { notes });
    setSavingNotes(false);
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Cover gradient */}
      <div className={`h-32 bg-gradient-to-r ${doc.coverColor} relative`}>
        <div className="absolute -bottom-8 left-8">
          <div className="w-16 h-16 rounded-2xl bg-card border-4 border-background flex items-center justify-center text-3xl shadow-lg">
            {doc.emoji}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-8 pt-14 pb-12">
        {/* Title */}
        <div className="mb-2">
          <h1 className="text-3xl font-bold">{doc.title}</h1>
          {doc.subtitle && (
            <p className="text-muted-foreground mt-1 text-lg">{doc.subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mb-8">
          <span>{doc.fileName}</span>
          <span>&middot;</span>
          <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
          {doc.status === "analyzed" && (
            <>
              <span>&middot;</span>
              <span className="text-emerald-500 font-medium">
                Deep Research Complete
              </span>
            </>
          )}
          {doc.companiesIngested && doc.companiesIngested > 0 && (
            <>
              <span>&middot;</span>
              <span className="text-primary font-medium">
                {doc.companiesIngested} companies saved to Data Farm
              </span>
            </>
          )}
        </div>

        {/* Dynamic blocks from document extraction */}
        <div className="space-y-4">
          {doc.blocks.map((block) => (
            <BlockRenderer key={block.id} block={block} />
          ))}
        </div>

        {/* Research section */}
        {doc.research ? (
          <ResearchView research={doc.research} />
        ) : (
          <div className="mt-8 rounded-xl border-2 border-dashed border-border p-8 text-center">
            <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <span className="text-3xl">&#128300;</span>
            </div>
            <p className="text-sm font-semibold mb-1">AI Deep Research</p>
            <p className="text-xs text-muted-foreground mb-1 max-w-md mx-auto">
              Run a live web-search-powered research agent to find:
            </p>
            <ul className="text-xs text-muted-foreground mb-4 space-y-0.5">
              <li>&#8226; Sourced TAM with analyst citations</li>
              <li>&#8226; Cross-referenced market growth rates</li>
              <li>&#8226; Hottest startups across seed to Series B</li>
              <li>&#8226; Competitive landscape and key trends</li>
            </ul>
            <button
              onClick={() => onAnalyze(doc.id)}
              disabled={analyzing}
              className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {analyzing ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Searching the web &amp; analyzing...
                </span>
              ) : (
                "Run Deep Research"
              )}
            </button>
          </div>
        )}

        {/* Notes */}
        <div className="mt-8 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg">&#128221;</span>
            <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
              Investment Notes
            </h3>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add your investment notes, thesis alignment, follow-up items..."
            className="w-full min-h-[120px] bg-transparent border border-border rounded-lg p-3 text-sm resize-y focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={handleSaveNotes}
              disabled={savingNotes || notes === doc.notes}
              className="px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {savingNotes ? "Saving..." : "Save Notes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
