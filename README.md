# CoSec AI — Corporate Secretarial Document Intelligence

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYOUR_GITHUB_USERNAME%2Fcosec-ai&env=NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,GEMINI_API_KEY&envDescription=See%20.env.local.example%20for%20descriptions&project-name=cosec-ai&repository-name=cosec-ai)

A private, single-user AI chatbot for querying corporate secretarial documents — board minutes, SSM statutory forms, constitutions, share registers, and more. Built with Next.js 14, Supabase pgvector, and Google Gemini.

---

## Features

- **PDF Upload** — Drag-and-drop PDF ingestion with real-time progress feedback
- **Semantic Search** — Vector similarity search over document chunks via Supabase pgvector
- **Cite-First Answers** — Every answer cites the source document filename
- **Document Taxonomy** — Auto-classifies uploads (Super Form, Board Minutes, S58, etc.) with colour-coded priority badges
- **Conversation History** — Chat with context of prior messages in the session
- **Compliance Flags** — AI is primed to flag Companies Act 2016 (Malaysia) compliance concerns
- **Fully Private** — No authentication, single-user local tool; all data stays in your Supabase project

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Next.js API Routes (serverless) |
| Database | Supabase (Postgres + pgvector) |
| AI Embeddings | Google Gemini `gemini-embedding-001` |
| AI Chat | Google Gemini `gemini-2.5-pro-preview-05-06` |
| PDF Parsing | `pdf-parse` (server-side only) |
| Storage | Supabase Storage (`cosec-uploads` bucket) |
| Hosting | Vercel |

---

## Setup

### 1. Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier is fine)
- A [Google AI Studio](https://aistudio.google.com) API key with Gemini access

---

### 2. Supabase Configuration

#### a. Enable the pgvector extension

In your Supabase project, go to **SQL Editor** and run:

```sql
create extension if not exists vector;
```

#### b. Create the database tables and function

Run the following SQL in the SQL Editor:

```sql
create extension if not exists vector;

create table public."CosecUploads" (
  id uuid not null default extensions.uuid_generate_v4(),
  file_name text not null,
  file_type text not null default 'application/pdf',
  file_url text not null,
  uploaded_at timestamp with time zone default now(),
  constraint cosec_uploads_pkey primary key (id),
  constraint cosec_uploads_file_type_check check (file_type = 'application/pdf')
);

create table public."CosecChunks" (
  id uuid not null default extensions.uuid_generate_v4(),
  upload_id uuid not null references public."CosecUploads"(id) on delete cascade,
  file_name text not null,
  chunk_index integer not null,
  chunk_text text not null,
  embedding vector(768),
  constraint cosec_chunks_pkey primary key (id)
);

create index on public."CosecChunks" using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create or replace function match_chunks(
  query_embedding vector(768),
  match_count int default 5
)
returns table (id uuid, file_name text, chunk_text text, similarity float)
language sql stable as $$
  select id, file_name, chunk_text,
    1 - (embedding <=> query_embedding) as similarity
  from public."CosecChunks"
  order by embedding <=> query_embedding
  limit match_count;
$$;
```

#### c. Create the Storage bucket

1. In your Supabase dashboard, go to **Storage**.
2. Create a new bucket named `cosec-uploads`.
3. Set the bucket to **Public** (so uploaded PDFs get a public URL).
4. Under **Policies**, add an INSERT policy allowing `anon` role to upload:

```sql
-- Allow anon uploads
CREATE POLICY "Allow anon uploads"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'cosec-uploads');

-- Allow anon reads
CREATE POLICY "Allow anon reads"
ON storage.objects FOR SELECT
TO anon
USING (bucket_id = 'cosec-uploads');

-- Allow anon deletes
CREATE POLICY "Allow anon deletes"
ON storage.objects FOR DELETE
TO anon
USING (bucket_id = 'cosec-uploads');
```

> **Note:** In production with multiple users, restrict these policies appropriately.

---

### 3. Local Development

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_GITHUB_USERNAME/cosec-ai.git
cd cosec-ai

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.local.example .env.local
# Edit .env.local and fill in your keys

# 4. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

### 4. Environment Variables

Copy `.env.local.example` to `.env.local` and fill in:

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (e.g. `https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon/public key |
| `GEMINI_API_KEY` | Google Gemini API key from AI Studio |

---

### 5. Deploy to Vercel

#### Option A — One-Click Deploy

Click the **Deploy with Vercel** button at the top of this README. Set the three environment variables when prompted.

#### Option B — Manual Deploy

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Set environment variables in the Vercel dashboard or via CLI:
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add GEMINI_API_KEY
```

The `vercel.json` in this repo sets:
- `/api/upload` → `maxDuration: 60s` (handles large PDFs with many chunks)
- `/api/chat` → `maxDuration: 30s`

---

## Usage

1. **Upload a PDF** — Drag a corporate document onto the upload panel (left sidebar). Supported types are auto-detected from the filename.
2. **Ask questions** — Type your question in the chat input. Examples:
   - *"Who are the current directors listed in the board minutes?"*
   - *"What is the authorised share capital as per the constitution?"*
   - *"Has the S58 form been filed for the latest director change?"*
   - *"What is the deadline for the next annual return?"*
3. **Review citations** — Every answer includes **SOURCE** filenames and **EVIDENCE** excerpts.
4. **Delete documents** — Hover over any document in the sidebar to reveal the delete button.

---

## Document Taxonomy

| File keyword | Auto-label | Priority |
|---|---|---|
| `superform`, `s14` | Super Form / S14 | 🔴 Critical |
| `s58`, `section-58` | Change of Directors (S58) | 🔴 Critical |
| `s51`, `section-51` | Change of Members (S51) | 🔴 Critical |
| `s78`, `section-78` | Share Allotment (S78) | 🔴 Critical |
| `minutes`, `board-minutes` | Board Minutes | 🟠 High |
| `resolution` | Board/Members Resolution | 🟠 High |
| `constitution`, `maa` | Constitution | 🟠 High |
| `annual-return` | Annual Return | 🟠 High |
| `sha`, `shareholder-agmt` | Shareholder Agreement | 🟡 Medium |
| `declaration`, `director` | Director Declaration | 🟡 Medium |
| *(default)* | Miscellaneous | ⚪ Low |

---

## Architecture

```
Browser
  │
  ├── GET  /          →  app/page.tsx
  │         (static shell: ChatPanel + UploadPanel + DocumentList)
  │
  ├── POST /api/upload →  app/api/upload/route.ts
  │         1. Parse multipart PDF
  │         2. pdf-parse text extraction (server-only)
  │         3. chunkText() → ~500-word overlapping chunks
  │         4. Gemini embedText() per chunk
  │         5. Supabase INSERT CosecUploads + CosecChunks
  │
  └── POST /api/chat  →  app/api/chat/route.ts
            1. Embed query via Gemini
            2. Supabase RPC match_chunks (cosine similarity top-5)
            3. Build context block from matched chunks
            4. Gemini generateContent with system prompt + context
            5. Return { answer, sources }
```

---

## Limitations & Notes

- **Scanned / image PDFs** — `pdf-parse` only extracts machine-readable text. Image-only PDFs will return an error. Use an OCR tool (e.g. Adobe Acrobat) to create text-layer PDFs first.
- **Chunk freshness** — If you re-upload a document, the old chunks remain. Delete the old entry via the sidebar first to avoid duplicate answers.
- **Rate limits** — Gemini embedding calls are sequential per chunk. Large documents (100+ pages) may approach the 60-second Vercel function limit. Consider splitting very large files.
- **Single user** — There is no authentication. Do not deploy this publicly if the documents are confidential.

---

## License

MIT
