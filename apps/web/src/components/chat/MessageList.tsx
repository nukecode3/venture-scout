"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/types/chat";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: ChatMessage[];
}

export function MessageList({ messages }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">&#128269;</span>
          </div>
          <h2 className="text-xl font-semibold mb-2">Venture Scout</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Find promising seed-stage startups in any market. Ask me to search,
            analyze, score, and export startup deal flow.
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                className="px-3 py-2 rounded-lg border border-border hover:bg-accent transition-colors text-left text-muted-foreground hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6">
      <div className="max-w-3xl mx-auto space-y-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

const SUGGESTIONS = [
  "Find seed-stage AI startups in healthcare",
  "Search for climate tech companies raising seed rounds",
  "What are the hottest fintech startups in Europe?",
  "Find developer tools startups at pre-seed stage",
];
