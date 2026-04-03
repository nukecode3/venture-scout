"use client";

import type { ChatMessage } from "@/types/chat";
import { StartupTable } from "../results/StartupTable";

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] ${
          isUser
            ? "bg-primary text-primary-foreground rounded-2xl rounded-br-md px-4 py-3"
            : "bg-transparent"
        }`}
      >
        {/* Tool call indicators */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="space-y-1 mb-2">
            {message.toolCalls.map((tc, i) => (
              <div
                key={i}
                className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg bg-accent/50"
              >
                {tc.status === "running" ? (
                  <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                ) : tc.status === "complete" ? (
                  <span className="text-green-500">&#10003;</span>
                ) : (
                  <span className="text-red-500">&#10007;</span>
                )}
                <span className="font-medium">{formatToolName(tc.toolName)}</span>
                {tc.durationMs && (
                  <span className="text-muted-foreground">
                    ({(tc.durationMs / 1000).toFixed(1)}s)
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Message text */}
        {message.content && (
          <div
            className={`text-sm leading-relaxed whitespace-pre-wrap ${
              isUser ? "" : "text-foreground"
            }`}
          >
            {message.content}
          </div>
        )}

        {/* Structured data (startup table) */}
        {message.structuredData && message.structuredData.length > 0 && (
          <div className="mt-3">
            <StartupTable startups={message.structuredData} />
          </div>
        )}
      </div>
    </div>
  );
}

function formatToolName(name: string): string {
  return name
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
