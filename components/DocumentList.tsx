'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import type { DocumentMeta, DocumentPriority, DocumentTaxonomyEntry } from '@/types';
import { getSupabaseBrowserClient } from '@/lib/supabase';

// ── Document Taxonomy ─────────────────────────────────────────────────────────

const TAXONOMY: DocumentTaxonomyEntry[] = [
  { keywords: ['superform', 's14'], label: 'Super Form / S14', priority: 'critical' },
  { keywords: ['s58', 'section-58'], label: 'Change of Directors (S58)', priority: 'critical' },
  { keywords: ['s51', 'section-51'], label: 'Change of Members (S51)', priority: 'critical' },
  { keywords: ['s78', 'section-78'], label: 'Share Allotment (S78)', priority: 'critical' },
  { keywords: ['minutes', 'board-minutes'], label: 'Board Minutes', priority: 'high' },
  { keywords: ['resolution'], label: 'Board/Members Resolution', priority: 'high' },
  { keywords: ['constitution', 'maa'], label: 'Constitution', priority: 'high' },
  { keywords: ['annual-return'], label: 'Annual Return', priority: 'high' },
  { keywords: ['certificate', 's17'], label: 'Certificate of Incorporation', priority: 'high' },
  { keywords: ['share-cert'], label: 'Share Certificate', priority: 'high' },
  { keywords: ['financial', 'accounts'], label: 'Financial Statement', priority: 'high' },
  { keywords: ['s46', 'address'], label: 'Change of Address (S46)', priority: 'high' },
  { keywords: ['s105', 'transfer'], label: 'Share Transfer (S105)', priority: 'high' },
  { keywords: ['form-49', 'legacy'], label: 'Legacy Form 49', priority: 'high' },
  { keywords: ['register'], label: 'Statutory Register', priority: 'high' },
  { keywords: ['sha', 'shareholder-agmt'], label: 'Shareholder Agreement', priority: 'medium' },
  { keywords: ['correspondence', 'letter'], label: 'Correspondence', priority: 'medium' },
  { keywords: ['s236', 'consent-sec'], label: 'Secretary Consent (S236)', priority: 'medium' },
  { keywords: ['declaration', 'director'], label: 'Director Declaration', priority: 'medium' },
  { keywords: ['notice', 'agenda'], label: 'Meeting Notice/Agenda', priority: 'medium' },
  { keywords: ['transcript', 'notes'], label: 'Meeting Transcript', priority: 'medium' },
];

function classifyDocument(fileName: string): { label: string; priority: DocumentPriority } {
  const lower = fileName.toLowerCase().replace(/[\s_]+/g, '-');
  for (const entry of TAXONOMY) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return { label: entry.label, priority: entry.priority };
    }
  }
  return { label: 'Miscellaneous', priority: 'low' };
}

const PRIORITY_DOT: Record<DocumentPriority, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-400',
  medium: 'bg-yellow-400',
  low: 'bg-gray-400',
};

const PRIORITY_LABEL: Record<DocumentPriority, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

// ── Component ─────────────────────────────────────────────────────────────────

interface DocumentListProps {
  refreshKey: number;
  onDocsLoaded: (docs: DocumentMeta[]) => void;
}

export default function DocumentList({ refreshKey, onDocsLoaded }: DocumentListProps) {
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('CosecUploads')
        .select('id, file_name, file_url, file_type, uploaded_at')
        .order('uploaded_at', { ascending: false });

      if (error) throw error;

      const enriched: DocumentMeta[] = (data ?? []).map((row) => {
        const { label, priority } = classifyDocument(row.file_name);
        return { ...row, label, priority };
      });

      setDocs(enriched);
      onDocsLoaded(enriched);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load documents.';
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [onDocsLoaded]);

  useEffect(() => {
    fetchDocuments();
  }, [refreshKey, fetchDocuments]);

  const deleteDocument = useCallback(
    async (doc: DocumentMeta) => {
      setDeletingId(doc.id);
      setConfirmDeleteId(null);
      try {
        const supabase = getSupabaseBrowserClient();

        // Delete from DB (cascade deletes chunks)
        const { error: dbError } = await supabase
          .from('CosecUploads')
          .delete()
          .eq('id', doc.id);

        if (dbError) throw dbError;

        // Best-effort: remove from Storage (ignore errors)
        const urlPath = new URL(doc.file_url).pathname;
        const storagePath = urlPath.split('/cosec-uploads/')[1];
        if (storagePath) {
          await supabase.storage.from('cosec-uploads').remove([storagePath]);
        }

        setDocs((prev) => prev.filter((d) => d.id !== doc.id));
        onDocsLoaded(docs.filter((d) => d.id !== doc.id));
        toast.success(`"${doc.file_name}" deleted.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Delete failed.';
        toast.error(msg);
      } finally {
        setDeletingId(null);
      }
    },
    [docs, onDocsLoaded]
  );

  // ── Skeleton Loader ──────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-muted">
          Documents
        </h3>
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="skeleton h-14 w-full rounded-xl"
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
    );
  }

  // ── Empty State ──────────────────────────────────────────────────────────
  if (docs.length === 0) {
    return (
      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-muted">
          Documents
        </h3>
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-subtle px-4 py-8 text-center">
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#8A9BB0"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mb-3 opacity-60"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="11" x2="12" y2="17" />
            <line x1="9" y1="14" x2="15" y2="14" />
          </svg>
          <p className="text-sm font-medium text-text-muted">No documents yet</p>
          <p className="mt-1 text-xs leading-relaxed text-text-muted/70">
            Upload your first corporate document to begin querying
          </p>
        </div>
      </div>
    );
  }

  // ── Document List ────────────────────────────────────────────────────────
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-muted">
        Documents ({docs.length})
      </h3>
      <ul className="flex flex-col gap-2">
        {docs.map((doc) => {
          const priority = doc.priority ?? 'low';
          const isDeleting = deletingId === doc.id;
          const isConfirming = confirmDeleteId === doc.id;

          return (
            <li
              key={doc.id}
              className="group relative flex items-start gap-3 rounded-xl border border-border-subtle bg-background/60 px-3 py-3 transition-all hover:border-accent/30 hover:bg-panel"
            >
              {/* Priority dot */}
              <div className="mt-1 flex-shrink-0">
                <span
                  className={`block h-2 w-2 rounded-full ${PRIORITY_DOT[priority]}`}
                  title={`Priority: ${PRIORITY_LABEL[priority]}`}
                />
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-medium text-text-primary"
                  title={doc.file_name}
                >
                  {doc.file_name}
                </p>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-[11px] text-text-muted">
                    {doc.label}
                  </span>
                  <span className="text-[10px] text-text-muted/50">·</span>
                  <span className="text-[11px] text-text-muted/70">
                    {new Date(doc.uploaded_at).toLocaleDateString('en-MY', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {/* Delete button — appears on hover or confirming */}
              <div className="flex-shrink-0 opacity-0 transition-opacity group-hover:opacity-100">
                {isConfirming ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => deleteDocument(doc)}
                      disabled={isDeleting}
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-red-400 hover:bg-red-500/10"
                      aria-label="Confirm delete"
                    >
                      {isDeleting ? '…' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded px-1.5 py-0.5 text-[11px] text-text-muted hover:bg-border-subtle"
                      aria-label="Cancel delete"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(doc.id)}
                    className="rounded p-1 text-text-muted/50 transition-colors hover:bg-red-500/10 hover:text-red-400"
                    aria-label={`Delete ${doc.file_name}`}
                    title="Delete document"
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                      <path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
