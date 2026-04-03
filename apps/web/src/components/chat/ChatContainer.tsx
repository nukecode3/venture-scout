"use client";

import { useChat } from "@/hooks/use-chat";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";

export function ChatContainer() {
  const { messages, isLoading, error, sendMessage, stopGeneration } = useChat();

  return (
    <div className="flex flex-col h-full">
      <MessageList messages={messages} />

      {error && (
        <div className="px-4 py-2 bg-red-500/10 border-t border-red-500/20">
          <p className="text-sm text-red-500 text-center">{error}</p>
        </div>
      )}

      <ChatInput
        onSend={sendMessage}
        onStop={stopGeneration}
        isLoading={isLoading}
      />
    </div>
  );
}
