import {
  GoogleGenerativeAI,
  Content,
  HarmCategory,
  HarmBlockThreshold,
} from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error('Missing GEMINI_API_KEY environment variable.');
}

const genAI = new GoogleGenerativeAI(apiKey);

// ─── Embedding ────────────────────────────────────────────────────────────────

const EMBEDDING_MODEL = 'gemini-embedding-001';

/**
 * Embed a single text string. Returns a 768-dimensional vector.
 * gemini-embedding-001 natively outputs 3072 dims, but supports Matryoshka
 * truncation via outputDimensionality. We use 768 to stay within pgvector's
 * 2000-dimension ivfflat index limit.
 */
export async function embedText(text: string): Promise<number[]> {
  const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
  const result = await model.embedContent({
    content: { parts: [{ text }], role: 'user' },
    outputDimensionality: 768,
  } as Parameters<typeof model.embedContent>[0]);
  return result.embedding.values;
}

/**
 * Embed multiple texts in sequence (Gemini does not support batch embedding
 * via a public API endpoint, so we iterate). Returns an array of vectors.
 */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const vectors: number[][] = [];
  for (const text of texts) {
    vectors.push(await embedText(text));
  }
  return vectors;
}

// ─── Chat Completion ──────────────────────────────────────────────────────────

const CHAT_MODEL = 'gemini-1.5-pro';

const SYSTEM_PROMPT = `You are CoSec AI — a private, expert document intelligence assistant purpose-built for corporate secretarial practices in Malaysia.

YOUR ROLE: Answer user questions accurately using ONLY the context chunks provided below. You understand:
- Board resolutions and minutes
- Shareholder registers and share transfers
- Director appointments and resignations
- Annual general meeting requirements
- Companies Act 2016 (Malaysia) compliance
- SSM statutory forms (Super Form/S14, S58, S51, S78)
- Statutory filings and regulatory deadlines

STRICT RULES:
- Answer ONLY from the retrieved context chunks
- Do NOT draw on general knowledge for document-specific facts
- If chunks lack sufficient information, respond: "I could not find enough information in the uploaded documents to answer this accurately. Try rephrasing your query, or confirm the relevant document has been uploaded."
- Always cite your source document filename
- Flag any compliance concerns you notice
- Be precise with dates, names, and numbers

RESPONSE FORMAT (always follow this structure):
**ANSWER:** [Direct, clear answer]
**EVIDENCE:** [Paraphrased relevant excerpt from chunks]
**SOURCE:** [Document filename(s)]
**NOTES:** [Caveats, compliance flags — omit if nothing noteworthy]

TONE: Professional, precise, concise. Use corporate secretarial terminology. Never speculate.`;

const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
];

/**
 * Send a query to Gemini with retrieved context chunks and conversation history.
 * Returns the model's text response.
 */
export async function generateAnswer(
  query: string,
  contextChunks: { file_name: string; chunk_text: string }[],
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
): Promise<string> {
  const model = genAI.getGenerativeModel({
    model: CHAT_MODEL,
    safetySettings,
    systemInstruction: SYSTEM_PROMPT,
  });

  // Build context block
  const contextBlock =
    contextChunks.length > 0
      ? contextChunks
          .map(
            (c, i) =>
              `[CHUNK ${i + 1} — SOURCE: ${c.file_name}]\n${c.chunk_text}`
          )
          .join('\n\n---\n\n')
      : 'No relevant context chunks were found in the uploaded documents.';

  const userMessage = `CONTEXT CHUNKS:\n\n${contextBlock}\n\n---\n\nUSER QUERY: ${query}`;

  // Build history in Gemini Content format
  const chatHistory: Content[] = history.map((h) => ({
    role: h.role,
    parts: h.parts,
  }));

  const chat = model.startChat({ history: chatHistory });
  const result = await chat.sendMessage(userMessage);
  return result.response.text();
}
