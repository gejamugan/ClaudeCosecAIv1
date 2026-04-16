'use client';

import { useMemo } from 'react';
import type { Message } from '@/types';

interface MessageBubbleProps {
  message: Message;
}

/**
 * Render bold (**text**) and newlines in AI responses without a full markdown parser.
 */
function renderAnswer(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    // Process bold markdown: **text**
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    const rendered = parts.map((part, partIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={partIdx} className="text-accent font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={partIdx}>{part}</span>;
    });
    return (
      <p key={lineIdx} className={line === '' ? 'mt-2' : 'mt-0'}>
        {rendered}
      </p>
    );
  });
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  const formattedTime = useMemo(() => {
    return message.timestamp.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [message.timestamp]);

  if (isUser) {
    return (
      <div className="flex animate-slide-up justify-end">
        <div className="max-w-[75%] rounded-2xl rounded-tr-sm bg-accent px-4 py-3 shadow-md">
          <p className="text-sm font-medium leading-relaxed text-[#0A0F1E]">
            {message.content}
          </p>
          <p className="mt-1 text-right text-[10px] text-[#0A0F1E]/60">
            {formattedTime}
          </p>
        </div>
      </div>
    );
  }

  // ── AI / assistant bubble ──────────────────────────────────────────────────
  return (
    <div className="flex animate-slide-up gap-3">
      {/* Avatar */}
      <div className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-accent/15 ring-1 ring-accent/30">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"
            fill="#C9A84C"
          />
        </svg>
      </div>

      <div className="min-w-0 flex-1">
        {/* Bubble */}
        <div className="rounded-2xl rounded-tl-sm border border-border-subtle bg-panel px-4 py-3 shadow-md"
          style={{ borderLeft: '3px solid #C9A84C' }}>
          <div className="prose-cosec text-sm leading-relaxed text-text-primary">
            {renderAnswer(message.content)}
          </div>
        </div>

        {/* Source Pills */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.sources.map((source) => (
              <span
                key={source}
                title={source}
                className="inline-flex max-w-[200px] items-center gap-1 truncate rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent"
              >
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="flex-shrink-0"
                >
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span className="truncate">{source}</span>
              </span>
            ))}
          </div>
        )}

        {/* Timestamp */}
        <p className="mt-1 text-[10px] text-text-muted">{formattedTime}</p>
      </div>
    </div>
  );
}

// ── Thinking Indicator (exported for use in ChatPanel) ─────────────────────────
export function ThinkingBubble() {
  return (
    <div className="flex animate-fade-in gap-3">
      <div className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-accent/15 ring-1 ring-accent/30">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"
            fill="#C9A84C"
          />
        </svg>
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border-subtle bg-panel px-4 py-3 shadow-md"
        style={{ borderLeft: '3px solid #C9A84C' }}>
        <span className="thinking-dot" />
        <span className="thinking-dot" />
        <span className="thinking-dot" />
      </div>
    </div>
  );
}
