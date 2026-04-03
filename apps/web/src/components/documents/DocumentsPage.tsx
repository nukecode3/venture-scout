"use client";

import { useDocuments } from "@/hooks/use-documents";
import { FileUpload } from "./FileUpload";
import { DocumentList } from "./DocumentList";
import { DocumentView } from "./DocumentView";

export function DocumentsPage() {
  const {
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
  } = useDocuments();

  const handleUpload = async (file: File) => {
    try {
      await uploadFile(file);
    } catch (err) {
      console.error("Upload failed:", err);
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Left panel - list + upload */}
      <div className="w-72 border-r border-border flex flex-col">
        <div className="p-4 border-b border-border">
          <FileUpload onUpload={handleUpload} uploading={uploading} />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <DocumentList
            documents={documents}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onDelete={deleteDocument}
          />
        </div>
      </div>

      {/* Right panel - document view */}
      {selected ? (
        <DocumentView
          key={selected.id}
          document={selected}
          analyzing={analyzing}
          onAnalyze={async (id) => {
            await analyzeDocument(id);
          }}
          onUpdate={async (id, updates) => {
            await updateDocument(id, updates);
          }}
        />
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">&#128196;</span>
            </div>
            <h2 className="text-xl font-semibold mb-2">Document Workspace</h2>
            <p className="text-muted-foreground text-sm">
              Upload pitch decks and investment theses to extract key info,
              run AI market research, and save structured notes.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
