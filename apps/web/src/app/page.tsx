"use client";

import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { DocumentsPage } from "@/components/documents/DocumentsPage";
import { DataFarmPage } from "@/components/datafarm/DataFarmPage";

type Tab = "chat" | "documents" | "datafarm";

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [chatKey, setChatKey] = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>("chat");

  const handleNewChat = () => {
    setChatKey((k) => k + 1);
    setActiveTab("chat");
  };

  return (
    <div className="h-screen flex flex-col">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      <div className="flex-1 flex overflow-hidden">
        {activeTab === "chat" && sidebarOpen && (
          <Sidebar onNewChat={handleNewChat} />
        )}

        <main className="flex-1 flex flex-col">
          {activeTab === "chat" && (
            <>
              {/* Sidebar toggle */}
              <div className="px-2 py-1 border-b border-border">
                <button
                  onClick={() => setSidebarOpen((o) => !o)}
                  className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground"
                  aria-label="Toggle sidebar"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              </div>
              <ChatContainer key={chatKey} />
            </>
          )}

          {activeTab === "documents" && <DocumentsPage />}
          {activeTab === "datafarm" && <DataFarmPage />}
        </main>
      </div>
    </div>
  );
}
