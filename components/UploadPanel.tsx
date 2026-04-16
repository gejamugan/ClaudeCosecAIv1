'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-hot-toast';
import type { UploadProgress, UploadResponse } from '@/types';

interface UploadPanelProps {
  onUploadSuccess: () => void;
}

const STAGE_MESSAGES: Record<UploadProgress['stage'], string> = {
  idle: '',
  uploading: 'Uploading PDF…',
  extracting: 'Extracting text…',
  chunking: 'Splitting into chunks…',
  embedding: 'Generating embeddings…',
  done: 'Indexed successfully!',
  error: 'Upload failed.',
};

const STAGE_PERCENT: Record<UploadProgress['stage'], number> = {
  idle: 0,
  uploading: 15,
  extracting: 35,
  chunking: 55,
  embedding: 80,
  done: 100,
  error: 0,
};

export default function UploadPanel({ onUploadSuccess }: UploadPanelProps) {
  const [progress, setProgress] = useState<UploadProgress>({
    stage: 'idle',
    percent: 0,
    message: '',
  });

  const setStage = useCallback((stage: UploadProgress['stage']) => {
    setProgress({
      stage,
      percent: STAGE_PERCENT[stage],
      message: STAGE_MESSAGES[stage],
    });
  }, []);

  const uploadFile = useCallback(
    async (file: File) => {
      if (file.type !== 'application/pdf') {
        toast.error('Only PDF files are accepted.');
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        toast.error('File must be under 20 MB.');
        return;
      }

      setStage('uploading');

      try {
        const formData = new FormData();
        formData.append('file', file);

        // Simulate progress stages while the real request runs
        const stageTimer1 = setTimeout(() => setStage('extracting'), 800);
        const stageTimer2 = setTimeout(() => setStage('chunking'), 1800);
        const stageTimer3 = setTimeout(() => setStage('embedding'), 3000);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        clearTimeout(stageTimer1);
        clearTimeout(stageTimer2);
        clearTimeout(stageTimer3);

        const data = (await res.json()) as UploadResponse & { error?: string };

        if (!res.ok || data.error) {
          throw new Error(data.error ?? 'Upload failed. Please try again.');
        }

        setStage('done');
        toast.success(
          `"${data.file_name}" indexed — ${data.chunk_count} chunk${data.chunk_count !== 1 ? 's' : ''}`
        );
        onUploadSuccess();

        // Reset after short delay so user sees completion
        setTimeout(() => {
          setProgress({ stage: 'idle', percent: 0, message: '' });
        }, 2200);
      } catch (err) {
        setStage('error');
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        toast.error(msg);
        setTimeout(() => {
          setProgress({ stage: 'idle', percent: 0, message: '' });
        }, 3000);
      }
    },
    [setStage, onUploadSuccess]
  );

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (file) uploadFile(file);
    },
    [uploadFile]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    noClick: true, // We use a custom button
    noKeyboard: false,
    disabled: progress.stage !== 'idle',
  });

  const isProcessing = progress.stage !== 'idle' && progress.stage !== 'error';

  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-text-muted">
        Upload Document
      </h3>

      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={[
          'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-all',
          isDragActive
            ? 'dropzone-active border-accent bg-accent/6'
            : 'border-border-subtle hover:border-accent/50',
          isProcessing ? 'pointer-events-none opacity-70' : 'cursor-default',
        ].join(' ')}
        aria-label="PDF drop zone"
      >
        <input {...getInputProps()} aria-label="File input" />

        {/* Animated ring when dragging */}
        {isDragActive && (
          <span
            className="absolute inset-0 rounded-xl border-2 border-accent animate-pulse-ring"
            aria-hidden="true"
          />
        )}

        {/* Icon */}
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-accent/10">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#C9A84C"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <polyline points="9 15 12 12 15 15" />
          </svg>
        </div>

        {isDragActive ? (
          <p className="text-sm font-medium text-accent">Drop PDF here</p>
        ) : (
          <>
            <p className="text-sm text-text-primary">
              Drag &amp; drop a PDF
            </p>
            <p className="mt-0.5 text-xs text-text-muted">or</p>
            <button
              type="button"
              onClick={open}
              disabled={isProcessing}
              className="mt-2 rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-[#0A0F1E] transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              Browse File
            </button>
            <p className="mt-2 text-[11px] text-text-muted">PDF only · max 20 MB</p>
          </>
        )}
      </div>

      {/* Progress Bar */}
      {progress.stage !== 'idle' && (
        <div className="mt-3 animate-fade-in">
          <div className="flex items-center justify-between text-[11px] text-text-muted">
            <span>{progress.message}</span>
            {progress.stage !== 'error' && (
              <span>{progress.percent}%</span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle">
            <div
              className={[
                'progress-bar-inner h-full rounded-full',
                progress.stage === 'error' ? 'bg-red-500' : '',
              ].join(' ')}
              style={{
                width: progress.stage === 'error' ? '100%' : `${progress.percent}%`,
                background:
                  progress.stage === 'error'
                    ? '#EF4444'
                    : 'linear-gradient(90deg, #A8832A, #C9A84C)',
              }}
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            />
          </div>
        </div>
      )}
    </div>
  );
}
