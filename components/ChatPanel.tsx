'use client';

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { toast } from 'react-hot-toast';
import MessageBubble, { ThinkingBubble } from '@/components/MessageBubble';
import type { Message, ChatResponse } from '@/types';
import { nanoid } from '@/lib/nanoid';

interface ChatPanelProps {
  messages: Message[];
  setMessages: Dispatch<SetStateAction<Message[]>>;
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'assistant',
  content:
    '**ANSWER:** Welcome to CoSec AI.\n\n' +
    'I am your private corporate secretarial document intelligence assistant, built for Malaysian company law and SSM compliance.\n\n' +
    '**How to begin:**\n' +
    '1. Upload a PDF document using the panel on the left (board minutes, statutory forms, constitutions, etc.).\n' +
    '2. Ask me any question about its contents — I will cite my sources precisely.\n\n' +
    'I answer **only** from your uploaded documents and will never speculate beyond what the documents contain.',
  sources: [],
  timestamp: new Date(),
};

export default function ChatPanel({ messages, setMessages }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to the bottom whenever messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Initialise welcome message once
  useEffect(() => {
    setMessages([WELCOME_MESSAGE]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMessage = useCallback(async () => {
    const query = input.trim();
    if (!query || isLoading) return;

    setInput('');
    inputRef.current?.focus();

    // Optimistically add the user message
    const userMsg: Message = {
      id: nanoid(),
      role: 'user',
      content: query,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // Build history for context (exclude welcome message)
      const history = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-10) // last 10 messages for context window management
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, history }),
      });

      const data = (await res.json()) as ChatResponse & { error?: string };

      if (!res.ok || data.error) {
        throw new Error(data.error ?? 'Unknown error from chat API.');
      }

      const assistantMsg: Message = {
        id: nanoid(),
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errMessage =
        err instanceof Error ? err.message : 'Failed to get response.';
      toast.error(errMessage);
      // Remove the optimistic user message on error
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(query); // Restore input
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, messages, setMessages]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      // Auto-resize textarea
      const el = e.target;
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    },
    []
  );

  const clearConversation = useCallback(() => {
    setMessages([WELCOME_MESSAGE]);
    setInput('');
  }, [setMessages]);

  return (
    <div className="flex h-full flex-col">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
        <div>
          <h2 className="font-serif text-lg text-text-primary">
            Document Query
          </h2>
          <p className="text-xs text-text-muted">
            Powered by Gemini · Private · Cite-first
          </p>
        </div>
        <button
          type="button"
          onClick={clearConversation}
          title="Clear conversation"
          className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-accent/40 hover:text-accent"
        >
          Clear chat
        </button>
      </header>

      {/* ── Messages ───────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
          {isLoading && <ThinkingBubble />}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* ── Input Area ─────────────────────────────────────────────────── */}
      <div className="border-t border-border-subtle bg-background/70 px-6 py-4 backdrop-blur-sm">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-3 rounded-xl border border-border-subtle bg-panel p-3 shadow-lg ring-1 ring-transparent transition-all focus-within:border-accent/50 focus-within:ring-accent/20">
            <textarea
              ref={inputRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Ask about board resolutions, director changes, statutory filings…"
              rows={1}
              disabled={isLoading}
              className="flex-1 resize-none bg-transparent text-sm leading-relaxed text-text-primary placeholder-text-muted focus:outline-none disabled:opacity-60"
              style={{ minHeight: '24px', maxHeight: '160px' }}
              aria-label="Chat input"
            />
            <button
              type="button"
              onClick={sendMessage}
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent text-[#0A0F1E] transition-all hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isLoading ? (
                <svg
                  className="h-4 w-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                </svg>
              ) : (
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              )}
            </button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-text-muted">
            Press <kbd className="rounded bg-border-subtle px-1 py-0.5 text-[10px]">Enter</kbd> to send
            &nbsp;·&nbsp;
            <kbd className="rounded bg-border-subtle px-1 py-0.5 text-[10px]">Shift+Enter</kbd> for new line
          </p>
        </div>
      </div>
    </div>
  );
}
