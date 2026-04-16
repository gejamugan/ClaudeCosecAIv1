import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';
import { embedText, generateAnswer } from '@/lib/gemini';
import type { ChatRequest, MatchedChunk } from '@/types';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    // ── 1. Parse request body ───────────────────────────────────────────────
    let body: ChatRequest;
    try {
      body = (await req.json()) as ChatRequest;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
    }

    const { query, history = [] } = body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json({ error: 'query is required.' }, { status: 400 });
    }

    const trimmedQuery = query.trim().slice(0, 2000); // safety cap

    // ── 2. Embed the user query ─────────────────────────────────────────────
    let queryEmbedding: number[];
    try {
      queryEmbedding = await embedText(trimmedQuery);
    } catch (embedError) {
      console.error('Query embedding error:', embedError);
      return NextResponse.json(
        { error: 'Failed to embed query. Check your GEMINI_API_KEY.' },
        { status: 500 }
      );
    }

    // ── 3. Vector search via Supabase RPC ───────────────────────────────────
    const supabase = getSupabaseServerClient();

    const { data: chunks, error: rpcError } = await supabase.rpc('match_chunks', {
      query_embedding: queryEmbedding,
      match_count: 5,
    });

    if (rpcError) {
      console.error('match_chunks RPC error:', rpcError);
      return NextResponse.json(
        { error: `Vector search failed: ${rpcError.message}` },
        { status: 500 }
      );
    }

    const matchedChunks: MatchedChunk[] = (chunks ?? []) as MatchedChunk[];

    // Filter out very low-similarity results (threshold: 0.30)
    const relevantChunks = matchedChunks.filter((c) => c.similarity >= 0.3);

    // ── 4. Build Gemini chat history from prior messages ────────────────────
    const geminiHistory = history.map((msg) => ({
      role: msg.role === 'user' ? ('user' as const) : ('model' as const),
      parts: [{ text: msg.content }],
    }));

    // ── 5. Generate answer via Gemini ───────────────────────────────────────
    let answer: string;
    try {
      answer = await generateAnswer(trimmedQuery, relevantChunks, geminiHistory);
    } catch (genError) {
      console.error('Gemini generate error:', genError);
      return NextResponse.json(
        { error: 'Failed to generate answer from AI model.' },
        { status: 500 }
      );
    }

    // ── 6. Extract unique source filenames ──────────────────────────────────
    const sources = [...new Set(relevantChunks.map((c) => c.file_name))];

    return NextResponse.json({ answer, sources });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    console.error('Chat route unhandled error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
