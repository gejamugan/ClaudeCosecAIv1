// Server-side only — never import this in client components
import pdfParse from 'pdf-parse';

const CHUNK_SIZE_WORDS = 500;
const OVERLAP_WORDS = 50;

/**
 * Extract plain text from a PDF buffer using pdf-parse.
 */
export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer);
  // Normalise whitespace: collapse multiple newlines / spaces
  return data.text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Split a string of text into overlapping word-boundary chunks.
 *
 * Strategy:
 *  1. Split text into sentences (rough heuristic: ". ", "! ", "? ").
 *  2. Accumulate sentences until the running word count hits CHUNK_SIZE_WORDS.
 *  3. When a chunk is full, slide back OVERLAP_WORDS worth of words from the end
 *     of the previous chunk to seed the next one.
 *
 * This preserves sentence boundaries and creates meaningful overlap.
 */
export function chunkText(text: string): string[] {
  // ── 1. Sentence-level split ──────────────────────────────────────────────
  // Split on punctuation followed by whitespace/newline, keeping the delimiter
  const sentenceRegex = /(?<=[.!?])\s+(?=[A-Z\u00C0-\u024F\d"])/g;
  const rawSentences = text.split(sentenceRegex).map((s) => s.trim()).filter(Boolean);

  // ── 2. Count words in a string ───────────────────────────────────────────
  const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

  // ── 3. Build chunks ───────────────────────────────────────────────────────
  const chunks: string[] = [];
  let currentSentences: string[] = [];
  let currentWordCount = 0;

  for (const sentence of rawSentences) {
    const sentWords = wordCount(sentence);

    // If adding this sentence would exceed the limit AND we already have content,
    // flush the current chunk and start an overlap window.
    if (currentWordCount + sentWords > CHUNK_SIZE_WORDS && currentWordCount > 0) {
      chunks.push(currentSentences.join(' ').trim());

      // Build overlap: take words from the end of the current chunk
      const allWords = currentSentences.join(' ').split(/\s+/);
      const overlapWords = allWords.slice(-OVERLAP_WORDS);

      // Seed next chunk with the overlap text as a single pseudo-sentence
      currentSentences = [overlapWords.join(' ')];
      currentWordCount = overlapWords.length;
    }

    currentSentences.push(sentence);
    currentWordCount += sentWords;
  }

  // Flush any remaining text
  if (currentSentences.length > 0) {
    const last = currentSentences.join(' ').trim();
    if (last) chunks.push(last);
  }

  // Deduplicate identical adjacent chunks (edge case)
  return chunks.filter((c, i) => i === 0 || c !== chunks[i - 1]);
}
