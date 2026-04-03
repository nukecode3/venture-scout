"use client";

import { useState } from "react";
import type { Startup, ScoredStartup } from "@venture-scout/core";
import { ScoreBar } from "./ScoreBar";
import { ExportDialog } from "./ExportDialog";

interface StartupTableProps {
  startups: (Startup | ScoredStartup)[];
}

type SortKey = "name" | "stage" | "location" | "score" | "funding";
type SortDir = "asc" | "desc";

function isScored(s: Startup | ScoredStartup): s is ScoredStartup {
  return "scores" in s;
}

export function StartupTable({ startups }: StartupTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [filter, setFilter] = useState("");
  const [showExport, setShowExport] = useState(false);

  const filtered = startups.filter(
    (s) =>
      s.name.toLowerCase().includes(filter.toLowerCase()) ||
      s.vertical.toLowerCase().includes(filter.toLowerCase()) ||
      s.location.toLowerCase().includes(filter.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortKey) {
      case "name":
        return dir * a.name.localeCompare(b.name);
      case "stage":
        return dir * a.stage.localeCompare(b.stage);
      case "location":
        return dir * a.location.localeCompare(b.location);
      case "score":
        return dir * ((isScored(a) ? a.scores.overall : 0) - (isScored(b) ? b.scores.overall : 0));
      case "funding":
        return dir * ((isScored(a) ? a.totalFundingUsd : 0) - (isScored(b) ? b.totalFundingUsd : 0));
      default:
        return 0;
    }
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const SortHeader = ({ label, sortKeyVal }: { label: string; sortKeyVal: SortKey }) => (
    <th
      className="px-3 py-2 text-left text-xs font-medium text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
      onClick={() => handleSort(sortKeyVal)}
    >
      {label}
      {sortKey === sortKeyVal && (
        <span className="ml-1">{sortDir === "asc" ? "\u2191" : "\u2193"}</span>
      )}
    </th>
  );

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <input
          type="text"
          placeholder="Filter results..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring w-48"
        />
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {sorted.length} startup{sorted.length !== 1 ? "s" : ""}
          </span>
          <button
            onClick={() => setShowExport(true)}
            className="px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Export
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-border">
            <tr>
              {isScored(startups[0]) && <SortHeader label="#" sortKeyVal="score" />}
              <SortHeader label="Company" sortKeyVal="name" />
              <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">
                Vertical
              </th>
              <SortHeader label="Stage" sortKeyVal="stage" />
              <SortHeader label="Location" sortKeyVal="location" />
              {isScored(startups[0]) && (
                <>
                  <SortHeader label="Score" sortKeyVal="score" />
                  <SortHeader label="Funding" sortKeyVal="funding" />
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((startup, i) => (
              <tr
                key={startup.id || i}
                className="border-b border-border/50 hover:bg-accent/50 transition-colors"
              >
                {isScored(startup) && (
                  <td className="px-3 py-2 text-xs text-muted-foreground">
                    {startup.rank || i + 1}
                  </td>
                )}
                <td className="px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{startup.name}</p>
                    {startup.domain && (
                      <p className="text-xs text-muted-foreground">{startup.domain}</p>
                    )}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    {startup.vertical || "N/A"}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs">{startup.stage}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground">
                  {startup.location || "N/A"}
                </td>
                {isScored(startup) && (
                  <>
                    <td className="px-3 py-2">
                      <ScoreBar score={startup.scores.overall} />
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {startup.totalFundingUsd > 0
                        ? `$${(startup.totalFundingUsd / 1000000).toFixed(1)}M`
                        : "N/A"}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showExport && (
        <ExportDialog
          startups={startups}
          onClose={() => setShowExport(false)}
        />
      )}
    </div>
  );
}
