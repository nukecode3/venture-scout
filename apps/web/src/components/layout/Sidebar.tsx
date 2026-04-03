"use client";

import { useState, useEffect } from "react";
import type { SavedSearch } from "@/types/chat";

interface SidebarProps {
  onNewChat: () => void;
}

export function Sidebar({ onNewChat }: SidebarProps) {
  const [searches, setSearches] = useState<SavedSearch[]>([]);

  useEffect(() => {
    fetch("/api/searches")
      .then((r) => r.json())
      .then((data) => setSearches(data))
      .catch(() => {});
  }, []);

  return (
    <aside className="w-64 border-r border-border bg-card flex flex-col h-full">
      <div className="p-4">
        <button
          onClick={onNewChat}
          className="w-full px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity"
        >
          + New Search
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        <p className="px-2 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Recent Searches
        </p>
        {searches.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground text-center">
            No saved searches yet
          </p>
        ) : (
          <ul className="space-y-1">
            {searches.map((search) => (
              <li key={search.id}>
                <button className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-accent transition-colors truncate">
                  {search.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="p-4 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          Powered by Claude + MCP
        </p>
      </div>
    </aside>
  );
}
