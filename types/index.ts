// ─── Message Types ──────────────────────────────────────────────────────────

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  sources?: string[];
  timestamp: Date;
}

// ─── Document / Upload Types ─────────────────────────────────────────────────

export type DocumentPriority = 'critical' | 'high' | 'medium' | 'low';

export interface DocumentMeta {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  uploaded_at: string;
  label?: string;
  priority?: DocumentPriority;
}

export interface ChunkRecord {
  id: string;
  upload_id: string;
  file_name: string;
  chunk_index: number;
  chunk_text: string;
  embedding?: number[];
}

export interface MatchedChunk {
  id: string;
  file_name: string;
  chunk_text: string;
  similarity: number;
}

// ─── API Request / Response Types ────────────────────────────────────────────

export interface UploadResponse {
  success: boolean;
  file_name: string;
  chunk_count: number;
}

export interface ChatRequest {
  query: string;
  history: Pick<Message, 'role' | 'content'>[];
}

export interface ChatResponse {
  answer: string;
  sources: string[];
}

// ─── UI State Types ───────────────────────────────────────────────────────────

export interface UploadProgress {
  stage: 'idle' | 'uploading' | 'extracting' | 'chunking' | 'embedding' | 'done' | 'error';
  percent: number;
  message: string;
}

// ─── Document Taxonomy ────────────────────────────────────────────────────────

export interface DocumentTaxonomyEntry {
  keywords: string[];
  label: string;
  priority: DocumentPriority;
}
