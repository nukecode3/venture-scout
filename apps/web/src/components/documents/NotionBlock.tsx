"use client";

import { ReactNode } from "react";

interface NotionBlockProps {
  icon: string;
  title: string;
  children: ReactNode;
  className?: string;
}

export function NotionBlock({ icon, title, children, className = "" }: NotionBlockProps) {
  return (
    <div className={`rounded-xl border border-border bg-card p-5 ${className}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-lg">{icon}</span>
        <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">
          {title}
        </h3>
      </div>
      <div className="text-sm leading-relaxed">{children}</div>
    </div>
  );
}
