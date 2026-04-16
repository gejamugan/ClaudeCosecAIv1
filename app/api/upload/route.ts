import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase';
import { extractTextFromPdf, chunkText } from '@/lib/pdf';
import { embedBatch } from '@/lib/gemini';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    // ── 1. Parse multipart form data ────────────────────────────────────────
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'Only PDF files are accepted.' },
        { status: 400 }
      );
    }

    const maxBytes = 20 * 1024 * 1024; // 20 MB
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: 'File exceeds the 20 MB limit.' },
        { status: 400 }
      );
    }

    const fileName = file.name;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const supabase = getSupabaseServerClient();

    // ── 2. Upload raw PDF to Supabase Storage ───────────────────────────────
    const storagePath = `uploads/${Date.now()}_${fileName}`;
    const { error: storageError } = await supabase.storage
      .from('cosec-uploads')
      .upload(storagePath, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      });

    if (storageError) {
      console.error('Storage upload error:', storageError);
      return NextResponse.json(
        { error: `Storage upload failed: ${storageError.message}` },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from('cosec-uploads')
      .getPublicUrl(storagePath);

    const fileUrl = publicUrlData.publicUrl;

    // ── 3. Extract text from PDF (server-side only) ─────────────────────────
    let fullText: string;
    try {
      fullText = await extractTextFromPdf(buffer);
    } catch (pdfError) {
      console.error('PDF extraction error:', pdfError);
      return NextResponse.json(
        { error: 'Failed to extract text from PDF. Ensure the file is not password-protected.' },
        { status: 422 }
      );
    }

    if (!fullText || fullText.trim().length < 10) {
      return NextResponse.json(
        { error: 'PDF appears to contain no extractable text (may be image-only / scanned).' },
        { status: 422 }
      );
    }

    // ── 4. Chunk the text ───────────────────────────────────────────────────
    const chunks = chunkText(fullText);

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: 'No usable text chunks could be extracted from the PDF.' },
        { status: 422 }
      );
    }

    // ── 5. Embed all chunks via Gemini ──────────────────────────────────────
    let embeddings: number[][];
    try {
      embeddings = await embedBatch(chunks);
    } catch (embedError) {
      console.error('Embedding error:', embedError);
      return NextResponse.json(
        { error: 'Failed to generate embeddings. Check your GEMINI_API_KEY.' },
        { status: 500 }
      );
    }

    // ── 6. Insert into CosecUploads ─────────────────────────────────────────
    const { data: uploadRow, error: insertUploadError } = await supabase
      .from('CosecUploads')
      .insert({
        file_name: fileName,
        file_type: 'application/pdf',
        file_url: fileUrl,
      })
      .select('id')
      .single();

    if (insertUploadError || !uploadRow) {
      console.error('CosecUploads insert error:', insertUploadError);
      return NextResponse.json(
        { error: `Database insert failed: ${insertUploadError?.message ?? 'Unknown error'}` },
        { status: 500 }
      );
    }

    const uploadId: string = uploadRow.id;

    // ── 7. Insert all chunks into CosecChunks ───────────────────────────────
    const chunkRows = chunks.map((chunk, index) => ({
      upload_id: uploadId,
      file_name: fileName,
      chunk_index: index,
      chunk_text: chunk,
      embedding: embeddings[index],
    }));

    // Insert in batches of 50 to avoid payload limits
    const BATCH_SIZE = 50;
    for (let i = 0; i < chunkRows.length; i += BATCH_SIZE) {
      const batch = chunkRows.slice(i, i + BATCH_SIZE);
      const { error: chunkInsertError } = await supabase
        .from('CosecChunks')
        .insert(batch);

      if (chunkInsertError) {
        console.error('CosecChunks insert error:', chunkInsertError);
        // Attempt cleanup
        await supabase.from('CosecUploads').delete().eq('id', uploadId);
        return NextResponse.json(
          { error: `Failed to store document chunks: ${chunkInsertError.message}` },
          { status: 500 }
        );
      }
    }

    // ── 8. Return success ───────────────────────────────────────────────────
    return NextResponse.json({
      success: true,
      file_name: fileName,
      chunk_count: chunks.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    console.error('Upload route unhandled error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
