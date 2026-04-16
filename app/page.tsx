'use client';

import { useState, useCallback } from 'react';
import ChatPanel from '@/components/ChatPanel';
import UploadPanel from '@/components/UploadPanel';
import DocumentList from '@/components/DocumentList';
import type { Message, DocumentMeta } from '@/types';

export default function HomePage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [documents, setDocuments] = useState<DocumentMeta[]>([]);
  const [docsRefreshKey, setDocsRefreshKey] = useState(0);

  // Called by UploadPanel after a successful upload
  const handleUploadSuccess = useCallback(() => {
    setDocsRefreshKey((k) => k + 1);
  }, []);

  // Called by DocumentList when docs are loaded
  const handleDocsLoaded = useCallback((docs: DocumentMeta[]) => {
    setDocuments(docs);
  }, []);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* ── Left Sidebar ──────────────────────────────────────────────────── */}
      <aside className="flex w-full max-w-xs flex-shrink-0 flex-col border-r border-border-subtle bg-panel lg:max-w-sm">
        {/* Logo / Brand */}
        <div className="flex items-center gap-3 border-b border-border-subtle px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 ring-1 ring-accent/40">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M9 12h6M9 16h6M9 8h6M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z"
                stroke="#C9A84C"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h1 className="font-serif text-lg leading-tight text-text-primary">
              CoSec AI
            </h1>
            <p className="text-[11px] leading-tight text-text-muted">
              Document Intelligence
            </p>
          </div>
        </div>

        {/* Upload Panel */}
        <div className="border-b border-border-subtle px-4 py-4">
          <UploadPanel onUploadSuccess={handleUploadSuccess} />
        </div>

        {/* Document List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <DocumentList
            refreshKey={docsRefreshKey}
            onDocsLoaded={handleDocsLoaded}
          />
        </div>

        {/* Footer */}
        <div className="border-t border-border-subtle px-5 py-3">
          <p className="text-[11px] text-text-muted">
            {documents.length} document{documents.length !== 1 ? 's' : ''} indexed
            &nbsp;·&nbsp;
            <span className="text-accent/70">Private &amp; secure</span>
          </p>
        </div>
      </aside>

      {/* ── Main Chat Area ───────────────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col">
        <ChatPanel messages={messages} setMessages={setMessages} />
      </main>
    </div>
  );
}
