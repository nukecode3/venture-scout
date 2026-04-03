"use client";

import type { ParsedDocument } from "@/types/document";

interface DocumentListProps {
  documents: ParsedDocument[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function DocumentList({
  documents,
  selectedId,
  onSelect,
  onDelete,
}: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="text-xs text-muted-foreground px-1">
        No documents yet. Upload a pitch deck to get started.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {documents.map((doc) => (
        <div
          key={doc.id}
          onClick={() => onSelect(doc.id)}
          className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
            selectedId === doc.id
              ? "bg-primary/10 border border-primary/20"
              : "hover:bg-accent border border-transparent"
          }`}
        >
          <div className="min-w-0 flex-1 flex items-center gap-2.5">
            <span className="text-lg shrink-0">{doc.emoji}</span>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{doc.title}</p>
              <p className="text-[10px] text-muted-foreground truncate">
                {doc.fileName}
              </p>
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(doc.id);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
