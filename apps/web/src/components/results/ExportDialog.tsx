"use client";

import { useState } from "react";
import type { Startup, ScoredStartup } from "@venture-scout/core";

interface ExportDialogProps {
  startups: (Startup | ScoredStartup)[];
  onClose: () => void;
}

export function ExportDialog({ startups, onClose }: ExportDialogProps) {
  const [destination, setDestination] = useState<"notion" | "airtable">("notion");
  const [notionDbId, setNotionDbId] = useState("");
  const [airtableBaseId, setAirtableBaseId] = useState("");
  const [airtableTable, setAirtableTable] = useState("Startups");
  const [isExporting, setIsExporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleExport = async () => {
    setIsExporting(true);
    setResult(null);

    try {
      const config =
        destination === "notion"
          ? { databaseId: notionDbId }
          : { baseId: airtableBaseId, tableName: airtableTable };

      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination, startups, config }),
      });

      const data = await response.json();

      if (response.ok) {
        setResult(
          `Exported ${data.exportedCount} startups successfully!${
            data.failedCount > 0 ? ` (${data.failedCount} failed)` : ""
          }`
        );
      } else {
        setResult(`Export failed: ${data.error}`);
      }
    } catch (err) {
      setResult(`Export error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card rounded-xl border border-border shadow-lg w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-semibold">Export {startups.length} Startups</h3>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            &#10005;
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Destination selector */}
          <div className="flex gap-2">
            <button
              onClick={() => setDestination("notion")}
              className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                destination === "notion"
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent text-foreground hover:bg-accent/80"
              }`}
            >
              Notion
            </button>
            <button
              onClick={() => setDestination("airtable")}
              className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                destination === "airtable"
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent text-foreground hover:bg-accent/80"
              }`}
            >
              Airtable
            </button>
          </div>

          {/* Config fields */}
          {destination === "notion" ? (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Notion Database ID
              </label>
              <input
                type="text"
                value={notionDbId}
                onChange={(e) => setNotionDbId(e.target.value)}
                placeholder="e.g. abc123def456..."
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Airtable Base ID
                </label>
                <input
                  type="text"
                  value={airtableBaseId}
                  onChange={(e) => setAirtableBaseId(e.target.value)}
                  placeholder="e.g. appXXXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Table Name
                </label>
                <input
                  type="text"
                  value={airtableTable}
                  onChange={(e) => setAirtableTable(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            </>
          )}

          {result && (
            <p
              className={`text-sm ${
                result.includes("failed") || result.includes("error")
                  ? "text-red-500"
                  : "text-green-500"
              }`}
            >
              {result}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={
              isExporting ||
              (destination === "notion" && !notionDbId) ||
              (destination === "airtable" && !airtableBaseId)
            }
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {isExporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
