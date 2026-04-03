"use client";

import { useState, useEffect, useCallback } from "react";
import type { ParsedDocument } from "@/types/document";

export function useDocuments() {
  const [documents, setDocuments] = useState<ParsedDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const selected = documents.find((d) => d.id === selectedId) ?? null;

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const docs = await res.json();
        setDocuments(docs);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const uploadFile = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload failed");
      }
      const doc: ParsedDocument = await res.json();
      setDocuments((prev) => [...prev, doc]);
      setSelectedId(doc.id);
      return doc;
    } finally {
      setUploading(false);
    }
  };

  const analyzeDocument = async (id: string) => {
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/documents/${id}/analyze`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Analysis failed");
      }
      const updated: ParsedDocument = await res.json();
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
      return updated;
    } finally {
      setAnalyzing(false);
    }
  };

  const updateDocument = async (id: string, updates: Partial<ParsedDocument>) => {
    const res = await fetch(`/api/documents/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      const updated: ParsedDocument = await res.json();
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  };

  const deleteDocument = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  return {
    documents,
    selected,
    selectedId,
    setSelectedId,
    uploading,
    analyzing,
    uploadFile,
    analyzeDocument,
    updateDocument,
    deleteDocument,
  };
}
