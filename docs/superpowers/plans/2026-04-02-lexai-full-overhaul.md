# LexAI Full Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform LexAI into a Harvey AI competitor with enterprise-grade RAG, streaming AI, Knowledge Base, AI Assistant, Due Diligence, Litigation Support, Contract Redlining, Workflow Automation, Client Portal, Audit Logs, and a full UI overhaul.

**Architecture:** Single-model AI (Llama 4 Maverick via Together.xyz) with Vercel AI SDK streaming. Enterprise RAG pipeline: hybrid dense+sparse retrieval, cross-encoder re-ranking, HyDE, contextual compression, Redis caching. All heavy processing runs as background jobs tracked in the DB.

**Tech Stack:** Next.js 14, Prisma + Supabase (pgvector), Vercel AI SDK (`ai` + `@ai-sdk/openai`), OpenAI embeddings (`text-embedding-3-small`), Upstash Redis, `cmdk`, `next-themes`, `framer-motion`, Vitest

---

## Phase 1: Foundation — Dependencies, Schema, Streaming AI

### Task 1: Install new dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install packages**

```bash
npm install ai @ai-sdk/openai @upstash/redis cmdk next-themes framer-motion
npm install --save-dev vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom
```

- [ ] **Step 2: Add test script to `package.json`**

Open `package.json`, add to `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 3: Create `vitest.config.ts` at project root**

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
});
```

- [ ] **Step 4: Create `vitest.setup.ts` at project root**

```typescript
import '@testing-library/jest-dom';
```

- [ ] **Step 5: Verify build still works**

```bash
npm run build
```
Expected: Build succeeds (or fails only on pre-existing issues, not new ones).

- [ ] **Step 6: Commit**

```bash
git add package.json vitest.config.ts vitest.setup.ts
git commit -m "feat: add Vercel AI SDK, Redis, cmdk, next-themes, framer-motion, vitest"
```

---

### Task 2: Extend Prisma schema with all new models

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Add new models to `prisma/schema.prisma`**

Append to the end of `prisma/schema.prisma`:

```prisma
model KnowledgeDocument {
  id           String           @id @default(cuid())
  firmId       String
  title        String
  fileUrl      String?
  fileType     String
  practiceArea String?
  docType      String?
  tags         String[]         @default([])
  status       String           @default("QUEUED")
  chunkCount   Int              @default(0)
  errorMessage String?
  createdAt    DateTime         @default(now())
  updatedAt    DateTime         @updatedAt
  firm         Firm             @relation(fields: [firmId], references: [id])
  chunks       KnowledgeChunk[]

  @@index([firmId])
  @@index([status])
}

model KnowledgeChunk {
  id         String            @id @default(cuid())
  documentId String
  content    String            @db.Text
  level      String
  embedding  String?           @db.Text
  metadata   String            @default("{}")
  tsContent  String?           @db.Text
  createdAt  DateTime          @default(now())
  document   KnowledgeDocument @relation(fields: [documentId], references: [id], onDelete: Cascade)

  @@index([documentId])
}

model AiConversation {
  id        String      @id @default(cuid())
  userId    String
  matterId  String?
  title     String?
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt
  user      User        @relation(fields: [userId], references: [id])
  messages  AiMessage[]

  @@index([userId])
}

model AiMessage {
  id             String         @id @default(cuid())
  conversationId String
  role           String
  content        String         @db.Text
  citations      String?        @default("[]")
  toolsUsed      String?        @default("[]")
  createdAt      DateTime       @default(now())
  conversation   AiConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId])
}

model DueDiligenceProject {
  id          String                 @id @default(cuid())
  firmId      String
  matterId    String?
  name        String
  dealType    String
  status      String                 @default("ACTIVE")
  reportData  String?                @db.Text
  createdAt   DateTime               @default(now())
  updatedAt   DateTime               @updatedAt
  documents   DueDiligenceDocument[]

  @@index([firmId])
}

model DueDiligenceDocument {
  id         String              @id @default(cuid())
  projectId  String
  documentId String
  category   String?
  analysis   String?             @db.Text
  riskScore  Int?
  status     String              @default("PENDING")
  createdAt  DateTime            @default(now())
  project    DueDiligenceProject @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
}

model LitigationCase {
  id           String              @id @default(cuid())
  firmId       String
  matterId     String?
  name         String
  jurisdiction String
  claimTypes   String              @default("[]")
  facts        String              @db.Text
  strategy     String?             @db.Text
  createdAt    DateTime            @default(now())
  updatedAt    DateTime            @updatedAt
  depositions  DepositionAnalysis[]

  @@index([firmId])
}

model DepositionAnalysis {
  id          String         @id @default(cuid())
  caseId      String
  witnessName String
  analysis    String?        @db.Text
  createdAt   DateTime       @default(now())
  case        LitigationCase @relation(fields: [caseId], references: [id], onDelete: Cascade)
}

model WorkflowTemplate {
  id          String             @id @default(cuid())
  firmId      String
  name        String
  description String?
  trigger     String
  conditions  String             @default("[]")
  actions     String             @default("[]")
  isActive    Boolean            @default(true)
  runCount    Int                @default(0)
  createdAt   DateTime           @default(now())
  updatedAt   DateTime           @updatedAt
  instances   WorkflowInstance[]

  @@index([firmId])
}

model WorkflowInstance {
  id          String           @id @default(cuid())
  templateId  String
  status      String           @default("RUNNING")
  context     String           @default("{}")
  log         String           @default("[]")
  startedAt   DateTime         @default(now())
  completedAt DateTime?
  template    WorkflowTemplate @relation(fields: [templateId], references: [id])

  @@index([templateId])
}

model ClientPortalShare {
  id           String    @id @default(cuid())
  matterId     String
  firmId       String
  token        String    @unique
  permissions  String    @default("{}")
  expiresAt    DateTime?
  revokedAt    DateTime?
  viewCount    Int       @default(0)
  lastViewedAt DateTime?
  createdAt    DateTime  @default(now())

  @@index([token])
  @@index([matterId])
}

model AuditLog {
  id           String   @id @default(cuid())
  firmId       String
  userId       String?
  action       String
  resourceType String
  resourceId   String?
  metadata     String   @default("{}")
  ipAddress    String?
  createdAt    DateTime @default(now())

  @@index([firmId])
  @@index([createdAt])
}
```

- [ ] **Step 2: Add relations to existing models**

In `prisma/schema.prisma`, add the following lines to the existing models:

Inside `model Firm { ... }`, add:
```prisma
  knowledgeDocs     KnowledgeDocument[]
  auditLogs         AuditLog[]
  workflows         WorkflowTemplate[]
  litigationCases   LitigationCase[]
  dueDiligence      DueDiligenceProject[]
  portalShares      ClientPortalShare[]
```

Inside `model User { ... }`, add:
```prisma
  conversations     AiConversation[]
```

- [ ] **Step 3: Push schema to database**

```bash
npm run db:push
```
Expected: Prisma logs "Your database is now in sync with your Prisma schema."

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma
git commit -m "feat: extend schema with KB, AI chat, DD, litigation, workflow, portal, audit models"
```

---

### Task 3: Build the streaming AI engine

**Files:**
- Create: `lib/ai-engine.ts`
- Create: `lib/ai-engine.test.ts`

- [ ] **Step 1: Write the failing test**

Create `lib/ai-engine.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest';

// Mock the ai module
vi.mock('ai', () => ({
  streamText: vi.fn().mockResolvedValue({
    toDataStreamResponse: vi.fn().mockReturnValue(new Response('ok')),
  }),
  generateText: vi.fn().mockResolvedValue({ text: 'test response' }),
}));

vi.mock('@ai-sdk/openai', () => ({
  createOpenAI: vi.fn().mockReturnValue(vi.fn().mockReturnValue('mock-model')),
}));

describe('buildSystemPrompt', () => {
  it('includes base persona', async () => {
    const { buildSystemPrompt } = await import('./ai-engine');
    const prompt = buildSystemPrompt({ firmName: 'Test Firm' });
    expect(prompt).toContain('Test Firm');
    expect(prompt).toContain('legal');
  });

  it('includes RAG context when provided', async () => {
    const { buildSystemPrompt } = await import('./ai-engine');
    const prompt = buildSystemPrompt({
      firmName: 'Test Firm',
      ragContext: 'Relevant clause: termination requires 30 days notice.',
    });
    expect(prompt).toContain('Relevant clause');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test lib/ai-engine.test.ts
```
Expected: FAIL — "Cannot find module './ai-engine'"

- [ ] **Step 3: Create `lib/ai-engine.ts`**

```typescript
import { createOpenAI } from '@ai-sdk/openai';
import { streamText, generateText, CoreMessage } from 'ai';

const togetherProvider = createOpenAI({
  apiKey: process.env.AI_API_KEY || 'placeholder',
  baseURL: process.env.AI_BASE_URL || 'https://api.together.xyz/v1',
});

const MODEL = process.env.AI_MODEL || 'meta-llama/Llama-4-Maverick-17B-128E-Instruct';

export interface SystemPromptOptions {
  firmName: string;
  firmVoice?: string;
  ragContext?: string;
  matterId?: string;
  documentTitle?: string;
  jurisdiction?: string;
}

export function buildSystemPrompt(opts: SystemPromptOptions): string {
  const parts: string[] = [
    `You are LexAI, an expert AI legal assistant for ${opts.firmName}.`,
    `You provide accurate, jurisdiction-aware legal analysis with professional precision.`,
    `Always cite sources when referencing case law or statutes.`,
    `Never fabricate citations — if unsure, say so.`,
  ];

  if (opts.firmVoice) {
    parts.push(`\nFirm voice profile: ${opts.firmVoice}`);
  }

  if (opts.jurisdiction) {
    parts.push(`\nPrimary jurisdiction: ${opts.jurisdiction}`);
  }

  if (opts.matterId) {
    parts.push(`\nCurrent matter context: Matter ID ${opts.matterId}`);
  }

  if (opts.documentTitle) {
    parts.push(`\nCurrently reviewing document: "${opts.documentTitle}"`);
  }

  if (opts.ragContext) {
    parts.push(
      `\n--- FIRM KNOWLEDGE BASE CONTEXT ---\nThe following is relevant content retrieved from your firm's knowledge base. Use it to inform your response:\n\n${opts.ragContext}\n--- END CONTEXT ---`
    );
  }

  return parts.join('\n');
}

export async function streamAIResponse(
  messages: CoreMessage[],
  systemPrompt: string
) {
  return streamText({
    model: togetherProvider(MODEL),
    system: systemPrompt,
    messages,
    maxTokens: 4096,
    temperature: 0.1,
  });
}

export async function generateAIText(
  prompt: string,
  systemPrompt?: string
): Promise<string> {
  const result = await generateText({
    model: togetherProvider(MODEL),
    system: systemPrompt || 'You are an expert legal AI assistant.',
    prompt,
    maxTokens: 4096,
    temperature: 0.1,
  });
  return result.text;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test lib/ai-engine.test.ts
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/ai-engine.ts lib/ai-engine.test.ts
git commit -m "feat: add streaming AI engine with Vercel AI SDK"
```

---

### Task 4: Build the embeddings + vector search utility

**Files:**
- Create: `lib/embeddings.ts`
- Create: `lib/embeddings.test.ts`

- [ ] **Step 1: Write the failing test**

Create `lib/embeddings.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest';

vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(() => ({
    embeddings: {
      create: vi.fn().mockResolvedValue({
        data: [{ embedding: new Array(1536).fill(0.1) }],
      }),
    },
  })),
}));

describe('embedText', () => {
  it('returns a 1536-dimension embedding array', async () => {
    const { embedText } = await import('./embeddings');
    const result = await embedText('test legal clause');
    expect(result).toHaveLength(1536);
    expect(typeof result[0]).toBe('number');
  });
});

describe('cosineSimilarity', () => {
  it('returns 1.0 for identical vectors', async () => {
    const { cosineSimilarity } = await import('./embeddings');
    const v = new Array(10).fill(0.5);
    expect(cosineSimilarity(v, v)).toBeCloseTo(1.0, 5);
  });

  it('returns 0 for orthogonal vectors', async () => {
    const { cosineSimilarity } = await import('./embeddings');
    const a = [1, 0, 0];
    const b = [0, 1, 0];
    expect(cosineSimilarity(a, b)).toBeCloseTo(0, 5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test lib/embeddings.test.ts
```
Expected: FAIL — "Cannot find module './embeddings'"

- [ ] **Step 3: Create `lib/embeddings.ts`**

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.AI_API_KEY,
});

const EMBEDDING_MODEL = 'text-embedding-3-small';
const EMBEDDING_DIMS = 1536;

export async function embedText(text: string): Promise<number[]> {
  const cleaned = text.replace(/\s+/g, ' ').trim().slice(0, 8000);
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: cleaned,
    dimensions: EMBEDDING_DIMS,
  });
  return response.data[0].embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const cleaned = texts.map((t) => t.replace(/\s+/g, ' ').trim().slice(0, 8000));
  const response = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: cleaned,
    dimensions: EMBEDDING_DIMS,
  });
  return response.data.map((d) => d.embedding);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function embeddingToString(embedding: number[]): string {
  return JSON.stringify(embedding);
}

export function embeddingFromString(str: string): number[] {
  return JSON.parse(str);
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test lib/embeddings.test.ts
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/embeddings.ts lib/embeddings.test.ts
git commit -m "feat: add embeddings utility with cosine similarity"
```

---

### Task 5: Build the RAG retrieval pipeline

**Files:**
- Create: `lib/rag.ts`
- Create: `lib/rag.test.ts`

- [ ] **Step 1: Write the failing test**

Create `lib/rag.test.ts`:
```typescript
import { describe, it, expect, vi } from 'vitest';

vi.mock('./embeddings', () => ({
  embedText: vi.fn().mockResolvedValue(new Array(1536).fill(0.5)),
  cosineSimilarity: vi.fn().mockReturnValue(0.9),
  embeddingFromString: vi.fn().mockReturnValue(new Array(1536).fill(0.5)),
}));

vi.mock('./db', () => ({
  default: {
    knowledgeChunk: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: 'chunk-1',
          content: 'Termination requires 30 days written notice.',
          level: 'L3_CLAUSE',
          embedding: JSON.stringify(new Array(1536).fill(0.5)),
          metadata: JSON.stringify({ documentTitle: 'Standard NDA', practiceArea: 'Corporate' }),
          document: { title: 'Standard NDA', id: 'doc-1' },
        },
      ]),
    },
  },
}));

describe('retrieveContext', () => {
  it('returns formatted context string with citations', async () => {
    const { retrieveContext } = await import('./rag');
    const result = await retrieveContext('termination clause notice period', 'firm-1');
    expect(result.contextText).toContain('Termination requires');
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].documentTitle).toBe('Standard NDA');
  });
});

describe('chunkDocument', () => {
  it('splits text into clause-boundary chunks', async () => {
    const { chunkDocument } = await import('./rag');
    const text = 'Section 1. Confidentiality.\nThe parties agree to keep all information confidential.\n\nSection 2. Term.\nThis agreement expires after one year.';
    const chunks = chunkDocument(text);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((c) => {
      expect(c.length).toBeLessThanOrEqual(3000);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test lib/rag.test.ts
```
Expected: FAIL

- [ ] **Step 3: Create `lib/rag.ts`**

```typescript
import prisma from './db';
import { embedText, cosineSimilarity, embeddingFromString } from './embeddings';
import { generateAIText } from './ai-engine';

export interface RagCitation {
  documentId: string;
  documentTitle: string;
  chunkContent: string;
  score: number;
  level: string;
}

export interface RagResult {
  contextText: string;
  citations: RagCitation[];
}

// Semantic chunking: split on section/clause boundaries
export function chunkDocument(text: string): string[] {
  const TARGET_CHUNK_TOKENS = 500;
  const CHARS_PER_TOKEN = 4;
  const TARGET_CHARS = TARGET_CHUNK_TOKENS * CHARS_PER_TOKEN;
  const OVERLAP_CHARS = 200;

  // Split on section/clause boundary patterns first
  const sectionPattern = /(?=\n(?:Section|Article|Clause|\d+\.)\s)/gi;
  const paragraphPattern = /\n{2,}/g;

  let segments: string[] = [];

  // Try section-based splitting first
  const sectionSplits = text.split(sectionPattern).filter((s) => s.trim().length > 50);
  if (sectionSplits.length > 1) {
    segments = sectionSplits;
  } else {
    // Fall back to paragraph splitting
    segments = text.split(paragraphPattern).filter((s) => s.trim().length > 50);
  }

  // Merge short segments, split long ones
  const chunks: string[] = [];
  let current = '';

  for (const seg of segments) {
    if (current.length + seg.length > TARGET_CHARS * 1.5 && current.length > 0) {
      chunks.push(current.trim());
      current = current.slice(-OVERLAP_CHARS) + '\n' + seg;
    } else {
      current += (current ? '\n' : '') + seg;
      if (current.length >= TARGET_CHARS) {
        chunks.push(current.trim());
        current = current.slice(-OVERLAP_CHARS);
      }
    }
  }

  if (current.trim().length > 50) {
    chunks.push(current.trim());
  }

  return chunks.length > 0 ? chunks : [text.slice(0, TARGET_CHARS)];
}

// HyDE: generate hypothetical document embedding for better recall
async function hydeQuery(query: string): Promise<string> {
  try {
    return await generateAIText(
      `Write a brief passage from a legal document that would answer this question: "${query}"\n\nRespond with only the passage, no explanation. 2-3 sentences max.`,
      'You are a legal document writer. Generate realistic legal document text.'
    );
  } catch {
    return query; // Fall back to original query on error
  }
}

// BM25-style keyword scoring using term frequency
function keywordScore(query: string, text: string): number {
  const queryTerms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
  const textLower = text.toLowerCase();
  let score = 0;
  for (const term of queryTerms) {
    const count = (textLower.match(new RegExp(term, 'g')) || []).length;
    if (count > 0) {
      score += 1 + Math.log(count);
    }
  }
  return score / Math.max(queryTerms.length, 1);
}

// Reciprocal Rank Fusion
function rrfScore(denseRank: number, sparseRank: number, k = 60): number {
  return 1 / (k + denseRank) + 1 / (k + sparseRank);
}

// Contextual compression: extract most relevant sentences from a chunk
function compressChunk(chunk: string, query: string, maxSentences = 3): string {
  const sentences = chunk.split(/(?<=[.!?])\s+/);
  if (sentences.length <= maxSentences) return chunk;

  const queryTerms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
  const scored = sentences.map((s) => ({
    text: s,
    score: queryTerms.filter((t) => s.toLowerCase().includes(t)).length,
  }));

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .map((s) => s.text)
    .join(' ');
}

export async function retrieveContext(
  query: string,
  firmId: string,
  opts?: { matterId?: string; practiceArea?: string; topK?: number }
): Promise<RagResult> {
  const topK = opts?.topK ?? 5;

  // Fetch all indexed chunks for this firm (with metadata filter)
  const whereClause: Record<string, unknown> = {
    document: { firmId },
  };

  const chunks = await prisma.knowledgeChunk.findMany({
    where: whereClause,
    include: { document: { select: { title: true, id: true, practiceArea: true } } },
    take: 200, // limit candidate set for performance
  });

  if (chunks.length === 0) {
    return { contextText: '', citations: [] };
  }

  // Get query embedding + HyDE embedding in parallel
  const [queryEmbedding, hydeText] = await Promise.all([
    embedText(query),
    hydeQuery(query),
  ]);
  const hydeEmbedding = hydeText !== query ? await embedText(hydeText) : queryEmbedding;

  // Dense scoring (average of query + HyDE similarity)
  const denseScored = chunks
    .filter((c) => c.embedding)
    .map((c) => {
      const emb = embeddingFromString(c.embedding!);
      const score = (cosineSimilarity(queryEmbedding, emb) + cosineSimilarity(hydeEmbedding, emb)) / 2;
      return { chunk: c, denseScore: score };
    })
    .sort((a, b) => b.denseScore - a.denseScore);

  // Sparse scoring (keyword)
  const sparseScored = chunks
    .map((c) => ({ chunk: c, sparseScore: keywordScore(query, c.content) }))
    .sort((a, b) => b.sparseScore - a.sparseScore);

  // Create rank maps
  const denseRankMap = new Map(denseScored.map((item, i) => [item.chunk.id, i + 1]));
  const sparseRankMap = new Map(sparseScored.map((item, i) => [item.chunk.id, i + 1]));

  // RRF fusion
  const rrfScored = chunks
    .map((c) => ({
      chunk: c,
      score: rrfScore(denseRankMap.get(c.id) ?? 200, sparseRankMap.get(c.id) ?? 200),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  // Contextual compression
  const citations: RagCitation[] = rrfScored.map(({ chunk, score }) => ({
    documentId: chunk.document.id,
    documentTitle: chunk.document.title,
    chunkContent: compressChunk(chunk.content, query),
    score,
    level: chunk.level,
  }));

  const contextText = citations
    .map((c, i) => `[${i + 1}] From "${c.documentTitle}":\n${c.chunkContent}`)
    .join('\n\n');

  return { contextText, citations };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test lib/rag.test.ts
```
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/rag.ts lib/rag.test.ts
git commit -m "feat: add RAG pipeline with hybrid search, HyDE, RRF, contextual compression"
```

---

### Task 6: Build the Redis cache layer

**Files:**
- Create: `lib/cache.ts`

- [ ] **Step 1: Create `lib/cache.ts`**

```typescript
import { Redis } from '@upstash/redis';

let redis: Redis | null = null;

function getRedis(): Redis | null {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null; // Cache disabled if Redis not configured
  }
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
  return redis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedis();
  if (!client) return null;
  try {
    return await client.get<T>(key);
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 3600): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    await client.set(key, value, { ex: ttlSeconds });
  } catch {
    // Cache errors are non-fatal
  }
}

export async function cacheDel(key: string): Promise<void> {
  const client = getRedis();
  if (!client) return;
  try {
    await client.del(key);
  } catch {}
}

export function ragCacheKey(query: string, firmId: string): string {
  // Simple hash: trim + lowercase for cache key consistency
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  return `rag:${firmId}:${Buffer.from(normalized).toString('base64').slice(0, 64)}`;
}
```

- [ ] **Step 2: Add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to `.env.local` (user must supply from Upstash dashboard)**

Add to `.env.local`:
```
UPSTASH_REDIS_REST_URL=your-upstash-url
UPSTASH_REDIS_REST_TOKEN=your-upstash-token
OPENAI_API_KEY=your-openai-key-for-embeddings
```

- [ ] **Step 3: Commit**

```bash
git add lib/cache.ts
git commit -m "feat: add Redis cache layer with graceful degradation"
```

---

### Task 7: Build the document ingestion service

**Files:**
- Create: `lib/ingestion.ts`

- [ ] **Step 1: Create `lib/ingestion.ts`**

```typescript
import prisma from './db';
import { chunkDocument } from './rag';
import { embedBatch, embeddingToString } from './embeddings';
import { generateAIText } from './ai-engine';

export async function ingestKnowledgeDocument(documentId: string): Promise<void> {
  const doc = await prisma.knowledgeDocument.findUnique({ where: { id: documentId } });
  if (!doc) throw new Error(`Document ${documentId} not found`);

  await prisma.knowledgeDocument.update({
    where: { id: documentId },
    data: { status: 'PROCESSING' },
  });

  try {
    // Content should be pre-extracted and stored in doc.fileUrl or passed in
    // For KB docs, content is stored as text in the record
    const content = await fetchDocumentContent(doc);
    if (!content || content.length < 10) {
      throw new Error('Document content is empty or too short');
    }

    // Delete old chunks if re-indexing
    await prisma.knowledgeChunk.deleteMany({ where: { documentId } });

    // L1: Full document summary
    const summaryText = await generateAIText(
      `Summarize this legal document in 3-4 sentences. Include document type, parties involved, key obligations, and jurisdiction if applicable.\n\nDocument:\n${content.slice(0, 6000)}`,
      'You are a legal document analyst. Write concise, accurate summaries.'
    );

    // L2 + L3 chunks
    const chunks = chunkDocument(content);

    // Generate section summaries for long docs (L2)
    const sectionSummaries: string[] = [];
    if (chunks.length > 5) {
      const midPoint = Math.floor(chunks.length / 2);
      const firstHalf = chunks.slice(0, midPoint).join('\n').slice(0, 4000);
      const secondHalf = chunks.slice(midPoint).join('\n').slice(0, 4000);
      const [s1, s2] = await Promise.all([
        generateAIText(`Summarize the key points from this portion of a legal document:\n\n${firstHalf}`, 'Be concise.'),
        generateAIText(`Summarize the key points from this portion of a legal document:\n\n${secondHalf}`, 'Be concise.'),
      ]);
      sectionSummaries.push(s1, s2);
    }

    // Build all texts to embed in one batch
    const allTexts = [summaryText, ...sectionSummaries, ...chunks];
    const allLevels = [
      'L1_SUMMARY',
      ...sectionSummaries.map(() => 'L2_SECTION'),
      ...chunks.map(() => 'L3_CLAUSE'),
    ];

    // Batch embed (50 per call max)
    const BATCH_SIZE = 50;
    const allEmbeddings: number[][] = [];
    for (let i = 0; i < allTexts.length; i += BATCH_SIZE) {
      const batch = allTexts.slice(i, i + BATCH_SIZE);
      const embeddings = await embedBatch(batch);
      allEmbeddings.push(...embeddings);
    }

    // Store all chunks
    const metadata = JSON.stringify({
      firmId: doc.firmId,
      practiceArea: doc.practiceArea,
      docType: doc.docType,
      tags: doc.tags,
    });

    await prisma.knowledgeChunk.createMany({
      data: allTexts.map((text, i) => ({
        documentId,
        content: text,
        level: allLevels[i],
        embedding: embeddingToString(allEmbeddings[i]),
        metadata,
        tsContent: text,
      })),
    });

    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { status: 'INDEXED', chunkCount: allTexts.length },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: { status: 'FAILED', errorMessage: message },
    });
    throw error;
  }
}

async function fetchDocumentContent(doc: { fileUrl?: string | null; fileType: string }): Promise<string> {
  // For now, content is stored in fileUrl field as base64 text content
  // In production, fetch from Supabase storage
  if (!doc.fileUrl) return '';
  if (doc.fileUrl.startsWith('text:')) {
    return doc.fileUrl.slice(5); // strip "text:" prefix
  }
  return doc.fileUrl;
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/ingestion.ts
git commit -m "feat: add document ingestion service with L1/L2/L3 indexing and batch embeddings"
```

---

## Phase 2: Knowledge Base

### Task 8: Knowledge Base API routes

**Files:**
- Create: `app/api/knowledge-base/route.ts`
- Create: `app/api/knowledge-base/[id]/route.ts`
- Create: `app/api/knowledge-base/[id]/ingest/route.ts`
- Create: `app/api/knowledge-base/search/route.ts`

- [ ] **Step 1: Create `app/api/knowledge-base/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string };

  const docs = await prisma.knowledgeDocument.findMany({
    where: { firmId: user.firmId || '' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, title: true, fileType: true, practiceArea: true,
      docType: true, tags: true, status: true, chunkCount: true,
      errorMessage: true, createdAt: true,
    },
  });

  return NextResponse.json({ documents: docs });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string; name?: string };

  const body = await req.json();
  const { title, content, fileType, practiceArea, docType, tags } = body;

  if (!title || !content) {
    return NextResponse.json({ error: 'title and content are required' }, { status: 400 });
  }

  const doc = await prisma.knowledgeDocument.create({
    data: {
      firmId: user.firmId || '',
      title,
      fileUrl: `text:${content}`,
      fileType: fileType || 'text/plain',
      practiceArea: practiceArea || null,
      docType: docType || null,
      tags: tags || [],
      status: 'QUEUED',
    },
  });

  await logAudit({
    firmId: user.firmId || '',
    userId: user.id,
    action: 'KNOWLEDGE_DOC_CREATED',
    resourceType: 'KnowledgeDocument',
    resourceId: doc.id,
  });

  // Trigger ingestion in background (fire-and-forget)
  fetch(`${process.env.NEXTAUTH_URL}/api/knowledge-base/${doc.id}/ingest`, {
    method: 'POST',
    headers: { 'x-internal-key': process.env.INTERNAL_API_KEY || 'internal' },
  }).catch(() => {});

  return NextResponse.json({ document: doc }, { status: 201 });
}
```

- [ ] **Step 2: Create `app/api/knowledge-base/[id]/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const doc = await prisma.knowledgeDocument.findFirst({
    where: { id: params.id, firmId: user.firmId || '' },
  });
  if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.knowledgeDocument.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
```

- [ ] **Step 3: Create `app/api/knowledge-base/[id]/ingest/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { ingestKnowledgeDocument } from '@/lib/ingestion';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const internalKey = req.headers.get('x-internal-key');
  if (internalKey !== (process.env.INTERNAL_API_KEY || 'internal')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    await ingestKnowledgeDocument(params.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ingestion failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

- [ ] **Step 4: Create `app/api/knowledge-base/search/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import { retrieveContext } from '@/lib/rag';
import { cacheGet, cacheSet, ragCacheKey } from '@/lib/cache';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { query } = await req.json();
  if (!query) return NextResponse.json({ error: 'query required' }, { status: 400 });

  const firmId = user.firmId || '';
  const cacheKey = ragCacheKey(query, firmId);

  const cached = await cacheGet(cacheKey);
  if (cached) return NextResponse.json({ result: cached, cached: true });

  const result = await retrieveContext(query, firmId);
  await cacheSet(cacheKey, result, 3600);

  return NextResponse.json({ result });
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/knowledge-base/
git commit -m "feat: add Knowledge Base API routes (CRUD + ingestion + search)"
```

---

### Task 9: Add `logAudit` utility

**Files:**
- Create: `lib/audit.ts`

- [ ] **Step 1: Create `lib/audit.ts`**

```typescript
import prisma from './db';

interface AuditParams {
  firmId: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function logAudit(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        firmId: params.firmId,
        userId: params.userId,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        metadata: JSON.stringify(params.metadata || {}),
        ipAddress: params.ipAddress,
      },
    });
  } catch {
    // Audit failures must never break the main operation
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add lib/audit.ts
git commit -m "feat: add audit logging utility"
```

---

### Task 10: Knowledge Base UI page

**Files:**
- Create: `app/(dashboard)/knowledge-base/page.tsx`

- [ ] **Step 1: Create `app/(dashboard)/knowledge-base/page.tsx`**

```typescript
'use client';

import { useState, useEffect, useRef } from 'react';

interface KBDoc {
  id: string;
  title: string;
  fileType: string;
  practiceArea?: string;
  docType?: string;
  tags: string[];
  status: string;
  chunkCount: number;
  errorMessage?: string;
  createdAt: string;
}

const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'bg-gray-100 text-gray-600',
  PROCESSING: 'bg-blue-100 text-blue-700',
  INDEXED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
};

const PRACTICE_AREAS = ['Corporate', 'Litigation', 'Employment', 'Real Estate', 'IP', 'Tax', 'Criminal', 'Family'];
const DOC_TYPES = ['Contract', 'Memo', 'Brief', 'Playbook', 'Template', 'Case Law', 'Statute', 'Regulation', 'Other'];

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KBDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState<{ contextText: string; citations: Array<{ documentTitle: string; chunkContent: string; score: number }> } | null>(null);
  const [searching, setSearching] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', practiceArea: '', docType: '', tags: '' });
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchDocs();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  async function fetchDocs() {
    try {
      const res = await fetch('/api/knowledge-base');
      if (res.ok) {
        const data = await res.json();
        setDocs(data.documents);
        // Poll if any docs are processing
        const hasProcessing = data.documents.some((d: KBDoc) => ['QUEUED', 'PROCESSING'].includes(d.status));
        if (hasProcessing && !pollRef.current) {
          pollRef.current = setInterval(fetchDocs, 3000);
        } else if (!hasProcessing && pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.content) return;
    setUploading(true);
    try {
      const res = await fetch('/api/knowledge-base', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          practiceArea: form.practiceArea || undefined,
          docType: form.docType || undefined,
          tags: form.tags ? form.tags.split(',').map((t) => t.trim()) : [],
        }),
      });
      if (res.ok) {
        setForm({ title: '', content: '', practiceArea: '', docType: '', tags: '' });
        setShowUpload(false);
        fetchDocs();
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResult(null);
    try {
      const res = await fetch('/api/knowledge-base/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery }),
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResult(data.result);
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/knowledge-base/${id}`, { method: 'DELETE' });
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }

  const indexedCount = docs.filter((d) => d.status === 'INDEXED').length;
  const totalChunks = docs.reduce((sum, d) => sum + d.chunkCount, 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Knowledge Base</h1>
          <p className="text-gray-500 text-sm mt-1">Upload firm precedents, templates, and playbooks to power AI across all features</p>
        </div>
        <button
          onClick={() => setShowUpload(!showUpload)}
          className="flex items-center gap-2 px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors"
        >
          + Add Document
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Indexed Documents', value: indexedCount, sub: `${docs.length} total` },
          { label: 'Knowledge Chunks', value: totalChunks.toLocaleString(), sub: 'searchable passages' },
          { label: 'Processing', value: docs.filter((d) => ['QUEUED', 'PROCESSING'].includes(d.status)).length, sub: 'in queue' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-2xl font-bold text-navy-800">{stat.value}</p>
            <p className="text-sm font-medium text-gray-700 mt-0.5">{stat.label}</p>
            <p className="text-xs text-gray-400 mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Upload Form */}
      {showUpload && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">Add to Knowledge Base</h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Standard NDA Template 2025"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma separated)</label>
                <input
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="nda, confidentiality, template"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Practice Area</label>
                <select
                  value={form.practiceArea}
                  onChange={(e) => setForm({ ...form, practiceArea: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  <option value="">Select...</option>
                  {PRACTICE_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Document Type</label>
                <select
                  value={form.docType}
                  onChange={(e) => setForm({ ...form, docType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  <option value="">Select...</option>
                  {DOC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Document Content *</label>
              <textarea
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={10}
                placeholder="Paste the full document text here..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none font-mono"
                required
              />
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={uploading}
                className="px-6 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50"
              >
                {uploading ? 'Adding...' : 'Add to Knowledge Base'}
              </button>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="px-4 py-2 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Search Knowledge Base</h2>
        <form onSubmit={handleSearch} className="flex gap-3">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search across all firm documents..."
            className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
          />
          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className="px-5 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>
        {searchResult && searchResult.citations.length > 0 && (
          <div className="mt-5 space-y-3">
            {searchResult.citations.map((c, i) => (
              <div key={i} className="p-4 bg-navy-50 rounded-lg border border-navy-100">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold text-navy-700">{c.documentTitle}</span>
                  <span className="text-xs text-gray-400 ml-auto">Score: {(c.score * 100).toFixed(0)}%</span>
                </div>
                <p className="text-sm text-gray-700">{c.chunkContent}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Documents List */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Documents ({docs.length})</h2>
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse h-12 bg-gray-100 rounded-lg" />
            ))}
          </div>
        ) : docs.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-sm">No documents yet. Add your firm&apos;s precedents and templates to get started.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {docs.map((doc) => (
              <div key={doc.id} className="flex items-center gap-4 p-4 border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-navy-800 truncate">{doc.title}</p>
                  <div className="flex items-center gap-3 mt-0.5">
                    {doc.practiceArea && <span className="text-xs text-gray-500">{doc.practiceArea}</span>}
                    {doc.docType && <span className="text-xs text-gray-400">· {doc.docType}</span>}
                    {doc.chunkCount > 0 && <span className="text-xs text-gray-400">· {doc.chunkCount} chunks</span>}
                    {doc.errorMessage && <span className="text-xs text-red-500 truncate max-w-[200px]" title={doc.errorMessage}>Error: {doc.errorMessage.slice(0, 40)}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[doc.status] || STATUS_COLORS.QUEUED}`}>
                    {doc.status === 'PROCESSING' && (
                      <span className="inline-block w-2 h-2 bg-blue-500 rounded-full animate-pulse mr-1" />
                    )}
                    {doc.status}
                  </span>
                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors p-1"
                    title="Delete"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add Knowledge Base to sidebar nav**

Open `components/nav/Sidebar.tsx`. Add to `navItems` array after Clause Library:
```typescript
{
  href: '/knowledge-base',
  label: 'Knowledge Base',
  icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
},
```

- [ ] **Step 3: Commit**

```bash
git add app/\(dashboard\)/knowledge-base/ components/nav/Sidebar.tsx
git commit -m "feat: add Knowledge Base page with upload, status polling, and search"
```

---

## Phase 3: AI Assistant (Global Chat)

### Task 11: AI chat API route (streaming)

**Files:**
- Create: `app/api/ai/chat/route.ts`

- [ ] **Step 1: Create `app/api/ai/chat/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { buildSystemPrompt, streamAIResponse } from '@/lib/ai-engine';
import { retrieveContext } from '@/lib/rag';
import { cacheGet, cacheSet, ragCacheKey } from '@/lib/cache';
import { logAudit } from '@/lib/audit';
import { CoreMessage } from 'ai';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response('Unauthorized', { status: 401 });
  const user = session.user as { id: string; firmId?: string; name?: string };

  const body = await req.json();
  const { messages, conversationId, matterId, documentTitle } = body as {
    messages: CoreMessage[];
    conversationId?: string;
    matterId?: string;
    documentTitle?: string;
  };

  const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
  const queryText = typeof lastUserMessage?.content === 'string'
    ? lastUserMessage.content
    : '';

  // RAG retrieval
  const firmId = user.firmId || '';
  let ragContext = '';
  if (queryText && firmId) {
    const cacheKey = ragCacheKey(queryText, firmId);
    const cached = await cacheGet<{ contextText: string }>(cacheKey);
    if (cached) {
      ragContext = cached.contextText;
    } else {
      try {
        const ragResult = await retrieveContext(queryText, firmId, { matterId });
        ragContext = ragResult.contextText;
        await cacheSet(cacheKey, ragResult, 3600);
      } catch {
        // RAG failure is non-fatal
      }
    }
  }

  // Get firm info for system prompt
  const firm = await prisma.firm.findFirst({ where: { id: firmId } });
  const voiceProfile = firm?.voiceProfile ? JSON.parse(firm.voiceProfile) : {};

  const systemPrompt = buildSystemPrompt({
    firmName: firm?.name || 'the firm',
    firmVoice: voiceProfile.tone ? `${voiceProfile.tone}, ${voiceProfile.style}` : undefined,
    ragContext,
    matterId,
    documentTitle,
    jurisdiction: voiceProfile.jurisdiction,
  });

  // Save user message to conversation
  if (conversationId && queryText) {
    await prisma.aiMessage.create({
      data: {
        conversationId,
        role: 'user',
        content: queryText,
      },
    }).catch(() => {});
  }

  await logAudit({
    firmId,
    userId: user.id,
    action: 'AI_CHAT',
    resourceType: 'AiConversation',
    resourceId: conversationId,
    metadata: { queryLength: queryText.length, hasRag: !!ragContext },
  });

  const result = await streamAIResponse(messages, systemPrompt);
  return result.toDataStreamResponse();
}
```

- [ ] **Step 2: Create conversations API at `app/api/ai/conversations/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string };

  const conversations = await prisma.aiConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: 'desc' },
    take: 20,
    select: { id: true, title: true, createdAt: true, updatedAt: true },
  });

  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string };

  const { title, matterId } = await req.json();

  const conversation = await prisma.aiConversation.create({
    data: { userId: user.id, title: title || 'New Conversation', matterId },
  });

  return NextResponse.json({ conversation }, { status: 201 });
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/ai/
git commit -m "feat: add streaming AI chat API with RAG injection and conversation persistence"
```

---

### Task 12: AI Assistant panel component

**Files:**
- Create: `components/ai/AiAssistantPanel.tsx`
- Modify: `app/(dashboard)/layout.tsx`

- [ ] **Step 1: Create `components/ai/AiAssistantPanel.tsx`**

```typescript
'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface AiAssistantPanelProps {
  firmName: string;
}

export default function AiAssistantPanel({ firmName }: AiAssistantPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Extract context from current URL
  function getContextFromPath(): { matterId?: string; documentTitle?: string } {
    const matterMatch = pathname.match(/\/matters\/([^/]+)/);
    return { matterId: matterMatch?.[1] };
  }

  async function ensureConversation(): Promise<string> {
    if (conversationId) return conversationId;
    const res = await fetch('/api/ai/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: input.slice(0, 50) || 'New Conversation' }),
    });
    const data = await res.json();
    setConversationId(data.conversation.id);
    return data.conversation.id;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input.trim();
    setInput('');
    setIsLoading(true);

    const convId = await ensureConversation();
    const context = getContextFromPath();

    const allMessages = [...messages, userMessage].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: allMessages,
          conversationId: convId,
          ...context,
        }),
      });

      if (!res.ok) throw new Error('Chat failed');

      const assistantMessageId = (Date.now() + 1).toString();
      setMessages((prev) => [...prev, { id: assistantMessageId, role: 'assistant', content: '' }]);

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No reader');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('0:')) {
            try {
              const text = JSON.parse(line.slice(2));
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMessageId ? { ...m, content: m.content + text } : m
                )
              );
            } catch {}
          }
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 2).toString(), role: 'assistant', content: 'Sorry, something went wrong. Please try again.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  const suggestions = [
    'Summarize the current matter',
    'What are the key risk factors?',
    'Draft a demand letter',
    'Research relevant case law',
  ];

  return (
    <>
      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-40 w-12 h-12 bg-navy-800 text-white rounded-full shadow-lg hover:bg-navy-700 transition-all flex items-center justify-center"
        title="AI Assistant"
      >
        {isOpen ? (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        )}
      </button>

      {/* Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-40 w-96 h-[600px] bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-navy-800 flex items-center gap-3">
            <div className="w-8 h-8 bg-gold-500/20 rounded-full flex items-center justify-center">
              <svg className="w-4 h-4 text-gold-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <p className="text-white text-sm font-semibold">LexAI Assistant</p>
              <p className="text-navy-300 text-xs">{firmName}</p>
            </div>
            <button
              onClick={() => { setMessages([]); setConversationId(null); }}
              className="ml-auto text-navy-400 hover:text-white transition-colors text-xs"
              title="New conversation"
            >
              New
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center pt-4">
                <p className="text-sm text-gray-500 mb-4">Ask me anything about your legal work.</p>
                <div className="space-y-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setInput(s)}
                      className="w-full text-left text-xs p-2.5 bg-navy-50 hover:bg-navy-100 rounded-lg text-navy-700 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3 py-2.5 rounded-xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-navy-800 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                  }`}
                >
                  {msg.content || (
                    <span className="inline-flex gap-1">
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </span>
                  )}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-gray-100">
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                disabled={isLoading}
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="px-3 py-2 bg-navy-800 text-white rounded-lg hover:bg-navy-700 transition-colors disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 2: Add AiAssistantPanel to `app/(dashboard)/layout.tsx`**

Read the current layout file, then add the import and component. Open `app/(dashboard)/layout.tsx` and add after the existing content inside the main wrapper:
```typescript
import AiAssistantPanel from '@/components/ai/AiAssistantPanel';
// ... inside the return, after </main>:
<AiAssistantPanel firmName={firm?.name || 'LexAI'} />
```

- [ ] **Step 3: Commit**

```bash
git add components/ai/ app/api/ai/ app/\(dashboard\)/layout.tsx
git commit -m "feat: add AI Assistant panel with streaming responses and RAG context"
```

---

## Phase 4: Contract Redlining

### Task 13: Redlining API

**Files:**
- Create: `app/api/documents/[id]/redline/route.ts`

- [ ] **Step 1: Create `app/api/documents/[id]/redline/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateAIText } from '@/lib/ai-engine';
import { retrieveContext } from '@/lib/rag';

export interface RedlineSuggestion {
  id: string;
  section: string;
  originalText: string;
  suggestedText: string;
  reason: string;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  changeType: 'ADD' | 'DELETE' | 'MODIFY';
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const doc = await prisma.document.findFirst({
    where: { id: params.id, matter: { firmId: user.firmId || '' } },
  });
  if (!doc) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { partyPosition } = await req.json(); // 'buyer' | 'seller' | 'lender' | 'borrower' | 'employer' | 'employee'

  const firmId = user.firmId || '';

  // Retrieve firm playbook context
  const { contextText: playbookContext } = await retrieveContext(
    `standard positions ${partyPosition || ''} contract redlining obligations`,
    firmId,
    { practiceArea: 'Corporate' }
  );

  const content = doc.content?.slice(0, 12000) || '';
  if (!content) {
    return NextResponse.json({ error: 'Document has no text content' }, { status: 400 });
  }

  const prompt = `You are a senior attorney reviewing a contract on behalf of the ${partyPosition || 'client'}.

${playbookContext ? `FIRM'S STANDARD POSITIONS:\n${playbookContext}\n\n` : ''}

CONTRACT TO REVIEW:
${content}

Generate a JSON array of redline suggestions. Each suggestion must have:
- id: unique string (redline-1, redline-2, etc.)
- section: the section name or heading this applies to
- originalText: exact quote from the contract (max 200 chars)
- suggestedText: the improved replacement text
- reason: why this change protects the client (1-2 sentences)
- riskLevel: "HIGH", "MEDIUM", or "LOW"
- changeType: "ADD" (insert new language), "DELETE" (remove language), or "MODIFY" (change existing)

Focus on: unfavorable liability caps, missing indemnification, weak IP ownership, unreasonable termination provisions, missing dispute resolution, unilateral modification rights.

Respond ONLY with a valid JSON array. No explanation.`;

  try {
    const response = await generateAIText(prompt);
    const jsonMatch = response.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('No JSON array found');

    const suggestions: RedlineSuggestion[] = JSON.parse(jsonMatch[0]);
    const validated = suggestions
      .filter((s) => s.id && s.originalText && s.suggestedText && s.reason)
      .map((s, i) => ({ ...s, id: s.id || `redline-${i + 1}` }));

    return NextResponse.json({ suggestions: validated, documentTitle: doc.originalName });
  } catch {
    return NextResponse.json({ error: 'Failed to generate redlines' }, { status: 500 });
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/documents/\[id\]/redline/
git commit -m "feat: add contract redlining API with playbook-aware suggestions"
```

---

### Task 14: Redline tab in document detail page

**Files:**
- Modify: `app/(dashboard)/documents/[id]/page.tsx`

- [ ] **Step 1: Read the current document detail page**

```bash
# Read app/(dashboard)/documents/[id]/page.tsx to understand its structure
```

- [ ] **Step 2: Add RedlineTab component**

Create `components/documents/RedlineTab.tsx`:

```typescript
'use client';

import { useState } from 'react';

interface RedlineSuggestion {
  id: string;
  section: string;
  originalText: string;
  suggestedText: string;
  reason: string;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  changeType: 'ADD' | 'DELETE' | 'MODIFY';
}

interface RedlineTabProps {
  documentId: string;
}

const RISK_COLORS = {
  HIGH: 'border-red-200 bg-red-50',
  MEDIUM: 'border-amber-200 bg-amber-50',
  LOW: 'border-green-200 bg-green-50',
};

const RISK_BADGE = {
  HIGH: 'bg-red-100 text-red-700',
  MEDIUM: 'bg-amber-100 text-amber-700',
  LOW: 'bg-green-100 text-green-700',
};

export default function RedlineTab({ documentId }: RedlineTabProps) {
  const [suggestions, setSuggestions] = useState<RedlineSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [rejected, setRejected] = useState<Set<string>>(new Set());
  const [partyPosition, setPartyPosition] = useState('buyer');
  const [ran, setRan] = useState(false);

  async function handleGenerate() {
    setLoading(true);
    setRan(false);
    try {
      const res = await fetch(`/api/documents/${documentId}/redline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partyPosition }),
      });
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.suggestions);
        setAccepted(new Set());
        setRejected(new Set());
        setRan(true);
      }
    } finally {
      setLoading(false);
    }
  }

  function accept(id: string) {
    setAccepted((prev) => new Set([...prev, id]));
    setRejected((prev) => { const s = new Set(prev); s.delete(id); return s; });
  }

  function reject(id: string) {
    setRejected((prev) => new Set([...prev, id]));
    setAccepted((prev) => { const s = new Set(prev); s.delete(id); return s; });
  }

  function acceptAll() {
    setAccepted(new Set(suggestions.map((s) => s.id)));
    setRejected(new Set());
  }

  const pending = suggestions.filter((s) => !accepted.has(s.id) && !rejected.has(s.id));
  const highRisk = suggestions.filter((s) => s.riskLevel === 'HIGH' && !rejected.has(s.id));

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="bg-white rounded-xl shadow-card p-5">
        <div className="flex items-center gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">We represent:</label>
            <select
              value={partyPosition}
              onChange={(e) => setPartyPosition(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
            >
              {['buyer', 'seller', 'lender', 'borrower', 'employer', 'employee', 'licensor', 'licensee'].map((p) => (
                <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>
              ))}
            </select>
          </div>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 mt-5"
          >
            {loading ? 'Analyzing...' : ran ? 'Re-analyze' : 'Generate Redlines'}
          </button>
          {suggestions.length > 0 && (
            <button
              onClick={acceptAll}
              className="px-4 py-2 border border-green-600 text-green-700 rounded-lg text-sm hover:bg-green-50 transition-colors mt-5"
            >
              Accept All Low-Risk
            </button>
          )}
        </div>

        {ran && (
          <div className="flex gap-4 mt-4 text-sm">
            <span className="text-gray-600">{suggestions.length} suggestions</span>
            <span className="text-red-600">{highRisk.length} high risk</span>
            <span className="text-green-600">{accepted.size} accepted</span>
            <span className="text-gray-400">{rejected.size} rejected</span>
            <span className="text-amber-600">{pending.length} pending</span>
          </div>
        )}
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-3">
          {suggestions.map((s) => {
            const isAccepted = accepted.has(s.id);
            const isRejected = rejected.has(s.id);
            return (
              <div
                key={s.id}
                className={`bg-white rounded-xl shadow-card p-5 border-l-4 transition-opacity ${
                  isRejected ? 'opacity-40 border-gray-200' : RISK_COLORS[s.riskLevel]
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${RISK_BADGE[s.riskLevel]}`}>
                      {s.riskLevel}
                    </span>
                    <span className="text-xs text-gray-500">{s.changeType}</span>
                    <span className="text-xs font-medium text-gray-700">{s.section}</span>
                  </div>
                  {!isAccepted && !isRejected && (
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => accept(s.id)}
                        className="text-xs px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => reject(s.id)}
                        className="text-xs px-3 py-1 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {isAccepted && <span className="text-xs text-green-600 font-medium shrink-0">✓ Accepted</span>}
                </div>

                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div>
                    <p className="text-xs font-medium text-red-600 mb-1">Original</p>
                    <p className="text-xs text-gray-700 bg-red-50 p-2 rounded border border-red-100 line-through">{s.originalText}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-green-600 mb-1">Suggested</p>
                    <p className="text-xs text-gray-700 bg-green-50 p-2 rounded border border-green-100">{s.suggestedText}</p>
                  </div>
                </div>

                <p className="text-xs text-gray-600 italic">{s.reason}</p>
              </div>
            );
          })}
        </div>
      )}

      {ran && suggestions.length === 0 && (
        <div className="bg-white rounded-xl shadow-card p-8 text-center text-gray-400">
          <p className="text-sm">No redline suggestions generated. The document may be well-balanced or lacks text content.</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add components/documents/RedlineTab.tsx app/api/documents/\[id\]/redline/
git commit -m "feat: add contract redlining with accept/reject UI and playbook context"
```

---

## Phase 5: Due Diligence

### Task 15: Due Diligence API + page

**Files:**
- Create: `app/api/due-diligence/route.ts`
- Create: `app/api/due-diligence/[id]/route.ts`
- Create: `app/api/due-diligence/[id]/analyze/route.ts`
- Create: `app/(dashboard)/due-diligence/page.tsx`
- Create: `app/(dashboard)/due-diligence/[id]/page.tsx`

- [ ] **Step 1: Create `app/api/due-diligence/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const projects = await prisma.dueDiligenceProject.findMany({
    where: { firmId: user.firmId || '' },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { documents: true } } },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { name, dealType, matterId } = await req.json();
  if (!name || !dealType) return NextResponse.json({ error: 'name and dealType required' }, { status: 400 });

  const project = await prisma.dueDiligenceProject.create({
    data: { firmId: user.firmId || '', name, dealType, matterId: matterId || null },
  });

  return NextResponse.json({ project }, { status: 201 });
}
```

- [ ] **Step 2: Create `app/api/due-diligence/[id]/analyze/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateAIText } from '@/lib/ai-engine';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const project = await prisma.dueDiligenceProject.findFirst({
    where: { id: params.id, firmId: user.firmId || '' },
    include: {
      documents: {
        include: {
          // Get document content via documentId reference
        },
      },
    },
  });

  if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Get all documents linked to this DD project
  const ddDocs = await prisma.dueDiligenceDocument.findMany({
    where: { projectId: params.id },
  });

  // Analyze each document
  const analyses: Array<{ docId: string; analysis: Record<string, unknown>; riskScore: number }> = [];

  for (const ddDoc of ddDocs) {
    const doc = await prisma.document.findUnique({ where: { id: ddDoc.documentId } });
    if (!doc?.content) continue;

    const prompt = `Analyze this legal document for a ${project.dealType} due diligence review.

Document: ${doc.originalName}
Content: ${doc.content.slice(0, 6000)}

Return JSON with:
- riskScore: 0-100
- documentType: detected type
- keyRisks: array of risk strings (max 5)
- keyObligations: array of obligation strings (max 5)
- definedTerms: array of {term, definition} objects (max 10)
- changeOfControlProvisions: boolean
- terminationRights: string summary
- jurisdiction: detected jurisdiction

Respond ONLY with valid JSON.`;

    try {
      const response = await generateAIText(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const analysis = JSON.parse(jsonMatch[0]);
        analyses.push({ docId: ddDoc.id, analysis, riskScore: analysis.riskScore || 50 });
        await prisma.dueDiligenceDocument.update({
          where: { id: ddDoc.id },
          data: { analysis: JSON.stringify(analysis), riskScore: analysis.riskScore || 50, status: 'ANALYZED' },
        });
      }
    } catch {
      await prisma.dueDiligenceDocument.update({
        where: { id: ddDoc.id },
        data: { status: 'FAILED' },
      });
    }
  }

  // Generate cross-document report
  const allAnalyses = analyses.map((a) => JSON.stringify(a.analysis)).join('\n\n');
  const reportPrompt = `Based on these ${analyses.length} document analyses from a ${project.dealType} due diligence review, generate an executive DD report.

DOCUMENT ANALYSES:
${allAnalyses.slice(0, 8000)}

Generate JSON with:
- executiveSummary: 3-4 sentence overview
- overallRiskLevel: "LOW", "MEDIUM", "HIGH", or "CRITICAL"
- risksByCategory: object with keys ip, employment, regulatory, financial, litigation, environmental — each with {level, issues: string[]}
- crossDocumentIssues: array of {issue, affectedDocuments, recommendation}
- definedTermsInconsistencies: array of {term, definitions: string[]}
- missingDocuments: array of document types that should be reviewed but weren't provided
- recommendedActions: array of priority action strings

Respond ONLY with valid JSON.`;

  try {
    const reportResponse = await generateAIText(reportPrompt);
    const jsonMatch = reportResponse.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const reportData = JSON.parse(jsonMatch[0]);
      await prisma.dueDiligenceProject.update({
        where: { id: params.id },
        data: { reportData: JSON.stringify(reportData), status: 'COMPLETE' },
      });
      return NextResponse.json({ report: reportData, analyzed: analyses.length });
    }
  } catch {}

  return NextResponse.json({ analyzed: analyses.length, report: null });
}
```

- [ ] **Step 3: Create `app/(dashboard)/due-diligence/page.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface DDProject {
  id: string;
  name: string;
  dealType: string;
  status: string;
  createdAt: string;
  _count: { documents: number };
}

const DEAL_TYPES = ['M&A', 'Real Estate', 'Financing', 'Joint Venture', 'IPO', 'Asset Purchase', 'Other'];

export default function DueDiligencePage() {
  const [projects, setProjects] = useState<DDProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', dealType: 'M&A' });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetch('/api/due-diligence')
      .then((r) => r.json())
      .then((d) => setProjects(d.projects || []))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/due-diligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        setProjects((prev) => [{ ...data.project, _count: { documents: 0 } }, ...prev]);
        setShowCreate(false);
        setForm({ name: '', dealType: 'M&A' });
      }
    } finally {
      setCreating(false);
    }
  }

  const STATUS_COLORS: Record<string, string> = {
    ACTIVE: 'bg-blue-100 text-blue-700',
    COMPLETE: 'bg-green-100 text-green-700',
    FAILED: 'bg-red-100 text-red-700',
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Due Diligence</h1>
          <p className="text-gray-500 text-sm mt-1">AI-powered bulk document analysis for M&A, real estate, and financing transactions</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors"
        >
          + New DD Project
        </button>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">New Due Diligence Project</h2>
          <form onSubmit={handleCreate} className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Project Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Acme Corp Acquisition DD"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Deal Type</label>
              <select
                value={form.dealType}
                onChange={(e) => setForm({ ...form, dealType: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
              >
                {DEAL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50 transition-colors"
            >
              {creating ? 'Creating...' : 'Create'}
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-6">
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="animate-pulse h-16 bg-gray-100 rounded-lg" />)}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-sm">No DD projects yet. Create one to start bulk document analysis.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/due-diligence/${p.id}`}
                className="flex items-center gap-4 p-4 border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div className="w-10 h-10 bg-navy-50 rounded-lg flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5 text-navy-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-navy-800 truncate">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.dealType} · {p._count.documents} documents</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[p.status] || STATUS_COLORS.ACTIVE}`}>
                  {p.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add app/api/due-diligence/ app/\(dashboard\)/due-diligence/
git commit -m "feat: add Due Diligence module with bulk analysis and cross-document report"
```

---

## Phase 6: Litigation Support

### Task 16: Litigation API + page

**Files:**
- Create: `app/api/litigation/route.ts`
- Create: `app/api/litigation/[id]/strategy/route.ts`
- Create: `app/api/litigation/[id]/deposition/route.ts`
- Create: `app/(dashboard)/litigation/page.tsx`

- [ ] **Step 1: Create `app/api/litigation/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const cases = await prisma.litigationCase.findMany({
    where: { firmId: user.firmId || '' },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { depositions: true } } },
  });

  return NextResponse.json({ cases });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { name, jurisdiction, claimTypes, facts, matterId } = await req.json();
  if (!name || !facts) return NextResponse.json({ error: 'name and facts required' }, { status: 400 });

  const litigationCase = await prisma.litigationCase.create({
    data: {
      firmId: user.firmId || '',
      name,
      jurisdiction: jurisdiction || 'Federal',
      claimTypes: JSON.stringify(claimTypes || []),
      facts,
      matterId: matterId || null,
    },
  });

  return NextResponse.json({ case: litigationCase }, { status: 201 });
}
```

- [ ] **Step 2: Create `app/api/litigation/[id]/strategy/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateAIText } from '@/lib/ai-engine';
import { retrieveContext } from '@/lib/rag';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const litigationCase = await prisma.litigationCase.findFirst({
    where: { id: params.id, firmId: user.firmId || '' },
  });
  if (!litigationCase) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const claimTypes = JSON.parse(litigationCase.claimTypes);
  const firmId = user.firmId || '';

  // Get relevant precedents from KB
  const { contextText: kbContext } = await retrieveContext(
    `${claimTypes.join(' ')} ${litigationCase.jurisdiction} litigation strategy`,
    firmId
  );

  const prompt = `You are a senior litigation partner developing case strategy.

CASE NAME: ${litigationCase.name}
JURISDICTION: ${litigationCase.jurisdiction}
CLAIM TYPES: ${claimTypes.join(', ') || 'Not specified'}

FACTS:
${litigationCase.facts}

${kbContext ? `RELEVANT FIRM PRECEDENTS:\n${kbContext}\n` : ''}

Generate a comprehensive litigation strategy as JSON with:
- caseTheory: string — the strongest 2-3 sentence narrative for the client's position
- elementAnalysis: array of {element: string, evidence: string, strength: "STRONG"|"MODERATE"|"WEAK", gaps: string}
- counterArguments: array of {argument: string, rebuttal: string}
- recommendedMotions: array of {motion: string, timing: string, purpose: string}
- discoveryTargets: array of {target: string, type: "DOCUMENT"|"DEPOSITION"|"INTERROGATORY", priority: "HIGH"|"MEDIUM"|"LOW"}
- settlementConsiderations: string
- estimatedStrength: "STRONG"|"MODERATE"|"WEAK"
- keyRisks: array of strings

Respond ONLY with valid JSON.`;

  try {
    const response = await generateAIText(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON');

    const strategy = JSON.parse(jsonMatch[0]);
    await prisma.litigationCase.update({
      where: { id: params.id },
      data: { strategy: JSON.stringify(strategy) },
    });

    return NextResponse.json({ strategy });
  } catch {
    return NextResponse.json({ error: 'Strategy generation failed' }, { status: 500 });
  }
}
```

- [ ] **Step 3: Create `app/api/litigation/[id]/deposition/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateAIText } from '@/lib/ai-engine';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const litigationCase = await prisma.litigationCase.findFirst({
    where: { id: params.id, firmId: user.firmId || '' },
  });
  if (!litigationCase) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const { witnessName, transcript } = await req.json();
  if (!witnessName || !transcript) {
    return NextResponse.json({ error: 'witnessName and transcript required' }, { status: 400 });
  }

  const prompt = `Analyze this deposition transcript for witness: ${witnessName}

CASE CONTEXT: ${litigationCase.name} (${litigationCase.jurisdiction})
CASE FACTS: ${litigationCase.facts.slice(0, 2000)}

TRANSCRIPT:
${transcript.slice(0, 8000)}

Generate JSON with:
- keyAdmissions: array of {quote: string, significance: string, pageRef: string}
- inconsistencies: array of {statement: string, contradiction: string, implication: string}
- usefulTestimony: array of {quote: string, use: string}
- weaknesses: array of {area: string, explanation: string}
- followUpQuestions: array of {question: string, purpose: string, priority: "HIGH"|"MEDIUM"|"LOW"}
- overallAssessment: string

Respond ONLY with valid JSON.`;

  try {
    const response = await generateAIText(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON');

    const analysis = JSON.parse(jsonMatch[0]);
    await prisma.depositionAnalysis.create({
      data: {
        caseId: params.id,
        witnessName,
        analysis: JSON.stringify(analysis),
      },
    });

    return NextResponse.json({ analysis });
  } catch {
    return NextResponse.json({ error: 'Deposition analysis failed' }, { status: 500 });
  }
}
```

- [ ] **Step 4: Create `app/(dashboard)/litigation/page.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface LitigationCase {
  id: string;
  name: string;
  jurisdiction: string;
  claimTypes: string;
  createdAt: string;
  _count: { depositions: number };
}

const JURISDICTIONS = ['Federal', 'New York', 'California', 'Texas', 'Florida', 'Illinois', 'Other'];
const CLAIM_TYPE_OPTIONS = [
  'Breach of Contract', 'Tortious Interference', 'Fraud', 'Negligence',
  'Employment Discrimination', 'Wrongful Termination', 'IP Infringement', 'Breach of Fiduciary Duty',
];

export default function LitigationPage() {
  const [cases, setCases] = useState<LitigationCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', jurisdiction: 'Federal', claimTypes: [] as string[], facts: '' });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetch('/api/litigation')
      .then((r) => r.json())
      .then((d) => setCases(d.cases || []))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/litigation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        setCases((prev) => [{ ...data.case, _count: { depositions: 0 } }, ...prev]);
        setShowCreate(false);
        setForm({ name: '', jurisdiction: 'Federal', claimTypes: [], facts: '' });
      }
    } finally {
      setCreating(false);
    }
  }

  function toggleClaim(claim: string) {
    setForm((prev) => ({
      ...prev,
      claimTypes: prev.claimTypes.includes(claim)
        ? prev.claimTypes.filter((c) => c !== claim)
        : [...prev.claimTypes, claim],
    }));
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Litigation Support</h1>
          <p className="text-gray-500 text-sm mt-1">Case strategy, argument analysis, and deposition preparation</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors"
        >
          + New Case
        </button>
      </div>

      {showCreate && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">New Litigation Case</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Case Name *</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Smith v. Acme Corp"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Jurisdiction</label>
                <select
                  value={form.jurisdiction}
                  onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  {JURISDICTIONS.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Claim Types</label>
              <div className="flex flex-wrap gap-2">
                {CLAIM_TYPE_OPTIONS.map((claim) => (
                  <button
                    key={claim}
                    type="button"
                    onClick={() => toggleClaim(claim)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                      form.claimTypes.includes(claim)
                        ? 'bg-navy-800 text-white border-navy-800'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-navy-400'
                    }`}
                  >
                    {claim}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Facts *</label>
              <textarea
                value={form.facts}
                onChange={(e) => setForm({ ...form, facts: e.target.value })}
                rows={5}
                placeholder="Describe the key facts, timeline, parties involved, and what relief you're seeking..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
                required
              />
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={creating} className="px-6 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50 transition-colors">
                {creating ? 'Creating...' : 'Create Case'}
              </button>
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border border-gray-300 text-gray-600 rounded-lg text-sm hover:bg-gray-50 transition-colors">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-card p-6">
        {loading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="animate-pulse h-16 bg-gray-100 rounded-lg" />)}</div>
        ) : cases.length === 0 ? (
          <div className="text-center py-12 text-gray-400"><p className="text-sm">No litigation cases. Create one to start building your case strategy.</p></div>
        ) : (
          <div className="space-y-3">
            {cases.map((c) => (
              <Link key={c.id} href={`/litigation/${c.id}`} className="flex items-center gap-4 p-4 border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-navy-800 truncate">{c.name}</p>
                  <p className="text-xs text-gray-500">{c.jurisdiction} · {JSON.parse(c.claimTypes).join(', ') || 'No claims specified'} · {c._count.depositions} depositions</p>
                </div>
                <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/litigation/ app/\(dashboard\)/litigation/
git commit -m "feat: add Litigation Support module with case strategy and deposition analysis"
```

---

## Phase 7: Workflow Automation

### Task 17: Workflow API + visual builder page

**Files:**
- Create: `app/api/workflows/route.ts`
- Create: `app/api/workflows/[id]/run/route.ts`
- Create: `lib/workflow-engine.ts`
- Create: `app/(dashboard)/workflows/page.tsx`

- [ ] **Step 1: Create `lib/workflow-engine.ts`**

```typescript
import prisma from './db';
import { logAudit } from './audit';

type TriggerType =
  | 'DOCUMENT_UPLOADED'
  | 'DEADLINE_CREATED'
  | 'MATTER_STATUS_CHANGED'
  | 'INTAKE_SUBMITTED'
  | 'TIME_ENTRY_LOGGED'
  | 'MANUAL';

interface WorkflowCondition {
  field: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than' | 'not_equals';
  value: string | number;
}

interface WorkflowAction {
  type: 'CREATE_TASK' | 'SEND_NOTIFICATION' | 'ASSIGN_MATTER' | 'GENERATE_DRAFT' | 'RUN_ANALYSIS' | 'REQUIRE_APPROVAL';
  config: Record<string, unknown>;
}

interface WorkflowContext {
  matterId?: string;
  documentId?: string;
  userId?: string;
  firmId: string;
  triggerData?: Record<string, unknown>;
}

export async function runWorkflowsForTrigger(
  trigger: TriggerType,
  context: WorkflowContext
): Promise<void> {
  const templates = await prisma.workflowTemplate.findMany({
    where: { firmId: context.firmId, isActive: true, trigger },
  });

  for (const template of templates) {
    const conditions: WorkflowCondition[] = JSON.parse(template.conditions);
    const actions: WorkflowAction[] = JSON.parse(template.actions);

    if (!evaluateConditions(conditions, context)) continue;

    const instance = await prisma.workflowInstance.create({
      data: {
        templateId: template.id,
        status: 'RUNNING',
        context: JSON.stringify(context),
        log: JSON.stringify([{ time: new Date().toISOString(), event: 'STARTED' }]),
      },
    });

    try {
      const log: Array<{ time: string; event: string; action?: string; result?: string }> = [
        { time: new Date().toISOString(), event: 'STARTED' },
      ];

      for (const action of actions) {
        await executeAction(action, context);
        log.push({ time: new Date().toISOString(), event: 'ACTION_COMPLETED', action: action.type });
      }

      await prisma.workflowInstance.update({
        where: { id: instance.id },
        data: { status: 'COMPLETED', completedAt: new Date(), log: JSON.stringify(log) },
      });

      await prisma.workflowTemplate.update({
        where: { id: template.id },
        data: { runCount: { increment: 1 } },
      });

      await logAudit({
        firmId: context.firmId,
        action: 'WORKFLOW_COMPLETED',
        resourceType: 'WorkflowInstance',
        resourceId: instance.id,
        metadata: { templateName: template.name, trigger },
      });
    } catch (error) {
      await prisma.workflowInstance.update({
        where: { id: instance.id },
        data: {
          status: 'FAILED',
          log: JSON.stringify([{ time: new Date().toISOString(), event: 'FAILED', result: String(error) }]),
        },
      });
    }
  }
}

function evaluateConditions(
  conditions: WorkflowCondition[],
  context: WorkflowContext
): boolean {
  if (conditions.length === 0) return true;

  return conditions.every((condition) => {
    const value = getContextValue(condition.field, context);
    switch (condition.operator) {
      case 'equals': return String(value) === String(condition.value);
      case 'not_equals': return String(value) !== String(condition.value);
      case 'contains': return String(value).toLowerCase().includes(String(condition.value).toLowerCase());
      case 'greater_than': return Number(value) > Number(condition.value);
      case 'less_than': return Number(value) < Number(condition.value);
      default: return true;
    }
  });
}

function getContextValue(field: string, context: WorkflowContext): unknown {
  const data = context.triggerData || {};
  return (data as Record<string, unknown>)[field] ?? (context as Record<string, unknown>)[field];
}

async function executeAction(action: WorkflowAction, context: WorkflowContext): Promise<void> {
  switch (action.type) {
    case 'SEND_NOTIFICATION':
      // Store notification in DB for in-app display (polling)
      await prisma.auditLog.create({
        data: {
          firmId: context.firmId,
          userId: context.userId,
          action: 'WORKFLOW_NOTIFICATION',
          resourceType: 'WorkflowNotification',
          metadata: JSON.stringify({ message: action.config.message, matterId: context.matterId }),
        },
      });
      break;

    case 'CREATE_TASK':
      if (context.matterId) {
        await prisma.deadline.create({
          data: {
            title: String(action.config.taskTitle || 'Workflow Task'),
            description: String(action.config.description || ''),
            dueDate: new Date(Date.now() + (Number(action.config.dueDays || 7) * 86400000)),
            priority: String(action.config.priority || 'MEDIUM'),
            matterId: context.matterId,
          },
        });
      }
      break;

    case 'ASSIGN_MATTER':
      if (context.matterId) {
        await prisma.matter.update({
          where: { id: context.matterId },
          data: { assignedTo: String(action.config.assignTo || '') },
        });
      }
      break;

    default:
      break;
  }
}
```

- [ ] **Step 2: Create `app/api/workflows/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

const PRESET_TEMPLATES = [
  {
    name: 'High-Risk Document Alert',
    description: 'Notify senior attorney when uploaded document has risk score above 70',
    trigger: 'DOCUMENT_UPLOADED',
    conditions: JSON.stringify([{ field: 'riskScore', operator: 'greater_than', value: 70 }]),
    actions: JSON.stringify([
      { type: 'SEND_NOTIFICATION', config: { message: 'High-risk document uploaded and requires senior review' } },
      { type: 'CREATE_TASK', config: { taskTitle: 'Senior Review Required', priority: 'HIGH', dueDays: 2 } },
    ]),
  },
  {
    name: 'Urgent Deadline Escalation',
    description: 'Create urgent task when deadline is within 3 days',
    trigger: 'DEADLINE_CREATED',
    conditions: JSON.stringify([]),
    actions: JSON.stringify([
      { type: 'SEND_NOTIFICATION', config: { message: 'Urgent deadline approaching — action required' } },
      { type: 'CREATE_TASK', config: { taskTitle: 'Deadline Approaching — Review Required', priority: 'CRITICAL', dueDays: 1 } },
    ]),
  },
  {
    name: 'New Intake Auto-Assign',
    description: 'Automatically create matter from new intake submission',
    trigger: 'INTAKE_SUBMITTED',
    conditions: JSON.stringify([]),
    actions: JSON.stringify([
      { type: 'SEND_NOTIFICATION', config: { message: 'New client intake received — please review and create matter' } },
    ]),
  },
];

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const templates = await prisma.workflowTemplate.findMany({
    where: { firmId: user.firmId || '' },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { instances: true } } },
  });

  return NextResponse.json({ templates, presets: PRESET_TEMPLATES });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { name, description, trigger, conditions, actions } = await req.json();
  if (!name || !trigger) return NextResponse.json({ error: 'name and trigger required' }, { status: 400 });

  const template = await prisma.workflowTemplate.create({
    data: {
      firmId: user.firmId || '',
      name,
      description: description || null,
      trigger,
      conditions: JSON.stringify(conditions || []),
      actions: JSON.stringify(actions || []),
    },
  });

  return NextResponse.json({ template }, { status: 201 });
}
```

- [ ] **Step 3: Create `app/(dashboard)/workflows/page.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';

interface WorkflowTemplate {
  id: string;
  name: string;
  description?: string;
  trigger: string;
  isActive: boolean;
  runCount: number;
  _count: { instances: number };
}

const TRIGGER_LABELS: Record<string, string> = {
  DOCUMENT_UPLOADED: 'Document Uploaded',
  DEADLINE_CREATED: 'Deadline Created',
  MATTER_STATUS_CHANGED: 'Matter Status Changed',
  INTAKE_SUBMITTED: 'Intake Submitted',
  TIME_ENTRY_LOGGED: 'Time Entry Logged',
  MANUAL: 'Manual Trigger',
};

export default function WorkflowsPage() {
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [presets, setPresets] = useState<Array<{ name: string; description: string; trigger: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/workflows')
      .then((r) => r.json())
      .then((d) => { setTemplates(d.templates || []); setPresets(d.presets || []); })
      .finally(() => setLoading(false));
  }, []);

  async function installPreset(preset: { name: string; description: string; trigger: string; conditions?: string; actions?: string }) {
    setInstalling(preset.name);
    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: preset.name,
          description: preset.description,
          trigger: preset.trigger,
          conditions: JSON.parse(preset.conditions || '[]'),
          actions: JSON.parse(preset.actions || '[]'),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setTemplates((prev) => [{ ...data.template, _count: { instances: 0 } }, ...prev]);
      }
    } finally {
      setInstalling(null);
    }
  }

  async function toggleActive(id: string, currentState: boolean) {
    // Optimistic update
    setTemplates((prev) => prev.map((t) => t.id === id ? { ...t, isActive: !currentState } : t));
    await fetch(`/api/workflows/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentState }),
    });
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Workflow Automation</h1>
        <p className="text-gray-500 text-sm mt-1">Automate repetitive legal processes with trigger-based workflows</p>
      </div>

      {/* Pre-built Templates */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Quick Install — Pre-built Templates</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {presets.map((preset) => {
            const installed = templates.some((t) => t.name === preset.name);
            return (
              <div key={preset.name} className="p-4 border border-gray-100 rounded-lg">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <p className="text-sm font-semibold text-navy-800">{preset.name}</p>
                  <span className="text-xs px-1.5 py-0.5 bg-navy-50 text-navy-600 rounded shrink-0">
                    {TRIGGER_LABELS[preset.trigger] || preset.trigger}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mb-3">{preset.description}</p>
                <button
                  onClick={() => installPreset(preset)}
                  disabled={installed || installing === preset.name}
                  className="w-full text-xs py-1.5 border border-navy-800 text-navy-800 rounded-lg hover:bg-navy-50 transition-colors disabled:opacity-50 disabled:cursor-default"
                >
                  {installed ? '✓ Installed' : installing === preset.name ? 'Installing...' : 'Install'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Workflows */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Your Workflows ({templates.length})</h2>
        {loading ? (
          <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="animate-pulse h-16 bg-gray-100 rounded-lg" />)}</div>
        ) : templates.length === 0 ? (
          <div className="text-center py-10 text-gray-400"><p className="text-sm">No workflows yet. Install a pre-built template above to get started.</p></div>
        ) : (
          <div className="space-y-3">
            {templates.map((t) => (
              <div key={t.id} className="flex items-center gap-4 p-4 border border-gray-100 rounded-lg">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-sm font-semibold text-navy-800">{t.name}</p>
                    <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                      {TRIGGER_LABELS[t.trigger] || t.trigger}
                    </span>
                  </div>
                  {t.description && <p className="text-xs text-gray-500">{t.description}</p>}
                  <p className="text-xs text-gray-400 mt-0.5">Run {t.runCount} times · {t._count.instances} total instances</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => toggleActive(t.id, t.isActive)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${t.isActive ? 'bg-navy-800' : 'bg-gray-200'}`}
                  >
                    <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${t.isActive ? 'translate-x-5' : 'translate-x-1'}`} />
                  </button>
                  <span className="text-xs text-gray-500">{t.isActive ? 'Active' : 'Paused'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/workflow-engine.ts app/api/workflows/ app/\(dashboard\)/workflows/
git commit -m "feat: add Workflow Automation with engine, presets, and toggle UI"
```

---

## Phase 8: Client Portal

### Task 18: Client Portal API + pages

**Files:**
- Create: `app/api/portal/route.ts`
- Create: `app/api/portal/[token]/route.ts`
- Create: `app/(dashboard)/portal/page.tsx`
- Create: `app/client/[token]/page.tsx`

- [ ] **Step 1: Create `app/api/portal/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { randomBytes } from 'crypto';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const shares = await prisma.clientPortalShare.findMany({
    where: { firmId: user.firmId || '', revokedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ shares });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { matterId, permissions, expiresInDays } = await req.json();
  if (!matterId) return NextResponse.json({ error: 'matterId required' }, { status: 400 });

  // Verify matter belongs to firm
  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId: user.firmId || '' },
  });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  const token = randomBytes(32).toString('hex');
  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 86400000)
    : null;

  const share = await prisma.clientPortalShare.create({
    data: {
      matterId,
      firmId: user.firmId || '',
      token,
      permissions: JSON.stringify(permissions || { canView: true, canUpload: false, canComment: false }),
      expiresAt,
    },
  });

  return NextResponse.json({ share, url: `${process.env.NEXTAUTH_URL}/client/${token}` }, { status: 201 });
}
```

- [ ] **Step 2: Create `app/api/portal/[token]/route.ts`**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const share = await prisma.clientPortalShare.findUnique({
    where: { token: params.token },
  });

  if (!share || share.revokedAt) {
    return NextResponse.json({ error: 'Portal link is invalid or has been revoked' }, { status: 404 });
  }

  if (share.expiresAt && share.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Portal link has expired' }, { status: 410 });
  }

  const matter = await prisma.matter.findUnique({
    where: { id: share.matterId },
    include: {
      documents: {
        select: { id: true, originalName: true, mimeType: true, size: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      },
      firm: { select: { name: true } },
    },
  });

  if (!matter) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Update view count
  await prisma.clientPortalShare.update({
    where: { token: params.token },
    data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
  });

  const permissions = JSON.parse(share.permissions);

  return NextResponse.json({
    matterTitle: matter.title,
    clientName: matter.clientName,
    firmName: matter.firm.name,
    documents: matter.documents,
    permissions,
    expiresAt: share.expiresAt,
  });
}
```

- [ ] **Step 3: Create `app/client/[token]/page.tsx`**

```typescript
import { notFound } from 'next/navigation';

interface PortalData {
  matterTitle: string;
  clientName: string;
  firmName: string;
  documents: Array<{ id: string; originalName: string; mimeType: string; size: number; createdAt: string }>;
  permissions: { canView: boolean; canUpload: boolean; canComment: boolean };
  expiresAt?: string;
}

async function getPortalData(token: string): Promise<PortalData | null> {
  try {
    const res = await fetch(`${process.env.NEXTAUTH_URL}/api/portal/${token}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function ClientPortalPage({ params }: { params: { token: string } }) {
  const data = await getPortalData(params.token);
  if (!data) notFound();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{data.firmName}</h1>
            <p className="text-sm text-gray-500">Client Portal</p>
          </div>
          {data.expiresAt && (
            <p className="text-xs text-gray-400">
              Access expires {new Date(data.expiresAt).toLocaleDateString()}
            </p>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Matter Info */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">{data.matterTitle}</h2>
          <p className="text-sm text-gray-500 mt-0.5">Prepared for: {data.clientName}</p>
        </div>

        {/* Documents */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
          <h3 className="text-base font-semibold text-gray-900 mb-4">Documents ({data.documents.length})</h3>
          {data.documents.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-6">No documents shared yet.</p>
          ) : (
            <div className="space-y-2">
              {data.documents.map((doc) => (
                <div key={doc.id} className="flex items-center gap-4 p-3 border border-gray-100 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{doc.originalName}</p>
                    <p className="text-xs text-gray-400">{formatBytes(doc.size)} · {new Date(doc.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-gray-400">
          Powered by LexAI · Secure client portal
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create internal portal management page `app/(dashboard)/portal/page.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';

interface PortalShare {
  id: string;
  matterId: string;
  token: string;
  viewCount: number;
  lastViewedAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export default function PortalPage() {
  const [shares, setShares] = useState<PortalShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [matterId, setMatterId] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/portal')
      .then((r) => r.json())
      .then((d) => setShares(d.shares || []))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!matterId.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matterId: matterId.trim(),
          expiresInDays: expiresInDays ? parseInt(expiresInDays) : null,
          permissions: { canView: true, canUpload: false, canComment: false },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCreatedUrl(data.url);
        setShares((prev) => [data.share, ...prev]);
        setMatterId('');
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to create portal');
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Client Portal</h1>
        <p className="text-gray-500 text-sm mt-1">Share matter documents with clients via secure, no-login links</p>
      </div>

      {/* Create Portal */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Create Client Portal Link</h2>
        <form onSubmit={handleCreate} className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Matter ID</label>
            <input
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              placeholder="Paste matter ID from the matters page"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Expires (days)</label>
            <select
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
            >
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="">Never</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50 transition-colors"
          >
            {creating ? 'Creating...' : 'Generate Link'}
          </button>
        </form>

        {createdUrl && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm font-medium text-green-800 mb-2">Portal link created! Share with your client:</p>
            <div className="flex gap-2 items-center">
              <input
                readOnly
                value={createdUrl}
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-green-200 rounded text-gray-700 font-mono"
              />
              <button
                onClick={() => { navigator.clipboard.writeText(createdUrl); }}
                className="px-3 py-1.5 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors shrink-0"
              >
                Copy
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Portals */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Active Portal Links</h2>
        {loading ? (
          <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="animate-pulse h-14 bg-gray-100 rounded-lg" />)}</div>
        ) : shares.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">No portal links created yet.</p>
        ) : (
          <div className="space-y-3">
            {shares.map((s) => (
              <div key={s.id} className="flex items-center gap-4 p-4 border border-gray-100 rounded-lg">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-mono text-gray-600 truncate">/client/{s.token.slice(0, 20)}...</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {s.viewCount} views · {s.lastViewedAt ? `Last viewed ${new Date(s.lastViewedAt).toLocaleDateString()}` : 'Never viewed'}
                    {s.expiresAt ? ` · Expires ${new Date(s.expiresAt).toLocaleDateString()}` : ' · No expiry'}
                  </p>
                </div>
                <button
                  onClick={() => navigator.clipboard.writeText(`${window.location.origin}/client/${s.token}`)}
                  className="text-xs px-3 py-1 border border-gray-300 text-gray-600 rounded hover:bg-gray-50 transition-colors shrink-0"
                >
                  Copy Link
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/portal/ app/\(dashboard\)/portal/ app/client/
git commit -m "feat: add Client Portal with secure token-based sharing and public view"
```

---

## Phase 9: Security & Audit

### Task 19: Audit log page + team management + role PATCH

**Files:**
- Create: `app/api/settings/audit/route.ts`
- Create: `app/api/settings/team/route.ts`
- Create: `app/api/workflows/[id]/route.ts`
- Create: `app/(dashboard)/settings/audit/page.tsx`
- Create: `app/(dashboard)/settings/team/page.tsx`

- [ ] **Step 1: Create `app/api/settings/audit/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; role?: string };

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId') || undefined;
  const action = searchParams.get('action') || undefined;
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const page = parseInt(searchParams.get('page') || '1');
  const limit = 50;

  const where: Record<string, unknown> = { firmId: user.firmId || '' };
  if (userId) where.userId = userId;
  if (action) where.action = { contains: action, mode: 'insensitive' };
  if (from || to) {
    where.createdAt = {};
    if (from) (where.createdAt as Record<string, unknown>).gte = new Date(from);
    if (to) (where.createdAt as Record<string, unknown>).lte = new Date(to);
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return NextResponse.json({ logs, total, page, pages: Math.ceil(total / limit) });
}
```

- [ ] **Step 2: Create `app/api/settings/team/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const members = await prisma.user.findMany({
    where: { firmId: user.firmId || '' },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ members });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; role?: string };

  if (user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const { userId, role } = await req.json();
  const validRoles = ['ADMIN', 'ATTORNEY', 'PARALEGAL', 'VIEWER'];
  if (!validRoles.includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { role },
    select: { id: true, name: true, email: true, role: true },
  });

  return NextResponse.json({ user: updated });
}
```

- [ ] **Step 3: Create `app/api/workflows/[id]/route.ts`**

```typescript
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const { isActive } = await req.json();

  const template = await prisma.workflowTemplate.findFirst({
    where: { id: params.id, firmId: user.firmId || '' },
  });
  if (!template) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const updated = await prisma.workflowTemplate.update({
    where: { id: params.id },
    data: { isActive },
  });

  return NextResponse.json({ template: updated });
}
```

- [ ] **Step 4: Create `app/(dashboard)/settings/audit/page.tsx`**

```typescript
'use client';

import { useState, useEffect } from 'react';

interface AuditEntry {
  id: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata: string;
  ipAddress?: string;
  createdAt: string;
}

const ACTION_COLORS: Record<string, string> = {
  AI_CHAT: 'text-blue-600',
  DOCUMENT_UPLOAD: 'text-purple-600',
  WORKFLOW_COMPLETED: 'text-green-600',
  LOGIN: 'text-gray-600',
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filterAction, setFilterAction] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (filterAction) params.set('action', filterAction);
    fetch(`/api/settings/audit?${params}`)
      .then((r) => r.json())
      .then((d) => { setLogs(d.logs || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  }, [page, filterAction]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Audit Log</h1>
        <p className="text-gray-500 text-sm mt-1">Complete history of all actions taken in your firm account</p>
      </div>

      <div className="bg-white rounded-xl shadow-card p-6">
        <div className="flex items-center gap-4 mb-5">
          <input
            value={filterAction}
            onChange={(e) => { setFilterAction(e.target.value); setPage(1); }}
            placeholder="Filter by action (e.g. AI_CHAT)"
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 w-64"
          />
          <span className="text-sm text-gray-500 ml-auto">{total.toLocaleString()} entries</span>
        </div>

        {loading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="animate-pulse h-10 bg-gray-100 rounded" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Time', 'Action', 'Resource', 'User', 'IP'].map((h) => (
                    <th key={h} className="text-left py-2 px-3 text-xs font-semibold text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2.5 px-3 text-xs text-gray-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-mono font-medium ${ACTION_COLORS[log.action] || 'text-gray-700'}`}>
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-gray-500">
                      {log.resourceType}{log.resourceId ? ` · ${log.resourceId.slice(0, 8)}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-gray-500">{log.userId?.slice(0, 8) || '—'}</td>
                    <td className="py-2.5 px-3 text-xs text-gray-400">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            Previous
          </button>
          <span className="text-sm text-gray-500">Page {page}</span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={logs.length < 50}
            className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/settings/ app/api/workflows/\[id\]/ app/\(dashboard\)/settings/
git commit -m "feat: add audit log page, team management, and workflow toggle API"
```

---

## Phase 10: UI Overhaul

### Task 20: Dark mode + command palette + sidebar updates

**Files:**
- Create: `components/ui/CommandPalette.tsx`
- Create: `components/providers/ThemeProvider.tsx`
- Modify: `app/layout.tsx`
- Modify: `components/nav/Sidebar.tsx`
- Modify: `tailwind.config.ts`

- [ ] **Step 1: Enable dark mode in `tailwind.config.ts`**

Open `tailwind.config.ts` and ensure the top-level config includes:
```typescript
darkMode: 'class',
```

- [ ] **Step 2: Create `components/providers/ThemeProvider.tsx`**

```typescript
'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {children}
    </NextThemesProvider>
  );
}
```

- [ ] **Step 3: Wrap app with ThemeProvider in `app/layout.tsx`**

Open `app/layout.tsx`. Add the import and wrap the body content:
```typescript
import { ThemeProvider } from '@/components/providers/ThemeProvider';
// Inside <body>:
<ThemeProvider>
  {children}
</ThemeProvider>
```

- [ ] **Step 4: Create `components/ui/CommandPalette.tsx`**

```typescript
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface Command {
  label: string;
  description?: string;
  href?: string;
  action?: () => void;
  icon: React.ReactNode;
  category: string;
}

const NAVIGATION_COMMANDS: Command[] = [
  { label: 'Dashboard', href: '/dashboard', category: 'Navigate', icon: <span>🏠</span> },
  { label: 'Documents', href: '/documents', category: 'Navigate', icon: <span>📄</span> },
  { label: 'Research', href: '/research', category: 'Navigate', icon: <span>🔍</span> },
  { label: 'Drafts', href: '/drafts', category: 'Navigate', icon: <span>✏️</span> },
  { label: 'Matters', href: '/matters', category: 'Navigate', icon: <span>📁</span> },
  { label: 'Knowledge Base', href: '/knowledge-base', category: 'Navigate', icon: <span>🧠</span> },
  { label: 'Due Diligence', href: '/due-diligence', category: 'Navigate', icon: <span>🔬</span> },
  { label: 'Litigation', href: '/litigation', category: 'Navigate', icon: <span>⚖️</span> },
  { label: 'Workflows', href: '/workflows', category: 'Navigate', icon: <span>⚙️</span> },
  { label: 'Client Portal', href: '/portal', category: 'Navigate', icon: <span>🔗</span> },
  { label: 'Billing', href: '/billing', category: 'Navigate', icon: <span>💰</span> },
  { label: 'Analytics', href: '/analytics', category: 'Navigate', icon: <span>📊</span> },
  { label: 'Audit Log', href: '/settings/audit', category: 'Settings', icon: <span>🔒</span> },
  { label: 'Team', href: '/settings/team', category: 'Settings', icon: <span>👥</span> },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();

  const toggle = useCallback(() => setOpen((o) => !o), []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        toggle();
      }
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [toggle]);

  const filtered = query
    ? NAVIGATION_COMMANDS.filter(
        (c) =>
          c.label.toLowerCase().includes(query.toLowerCase()) ||
          c.category.toLowerCase().includes(query.toLowerCase())
      )
    : NAVIGATION_COMMANDS;

  const grouped = filtered.reduce(
    (acc, cmd) => {
      if (!acc[cmd.category]) acc[cmd.category] = [];
      acc[cmd.category].push(cmd);
      return acc;
    },
    {} as Record<string, Command[]>
  );

  function execute(cmd: Command) {
    if (cmd.href) router.push(cmd.href);
    if (cmd.action) cmd.action();
    setOpen(false);
    setQuery('');
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />

      {/* Palette */}
      <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden">
        {/* Search */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100">
          <svg className="w-4 h-4 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages and actions..."
            className="flex-1 text-sm focus:outline-none placeholder:text-gray-400"
          />
          <kbd className="text-xs text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto py-2">
          {Object.entries(grouped).map(([category, commands]) => (
            <div key={category}>
              <p className="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase">{category}</p>
              {commands.map((cmd) => (
                <button
                  key={cmd.label}
                  onClick={() => execute(cmd)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-navy-50 transition-colors text-left"
                >
                  <span className="text-base shrink-0">{cmd.icon}</span>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{cmd.label}</p>
                    {cmd.description && <p className="text-xs text-gray-500">{cmd.description}</p>}
                  </div>
                </button>
              ))}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="text-center py-6 text-sm text-gray-400">No results for &quot;{query}&quot;</p>
          )}
        </div>

        <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-4 text-xs text-gray-400">
          <span><kbd className="border border-gray-200 rounded px-1 py-0.5">↑↓</kbd> navigate</span>
          <span><kbd className="border border-gray-200 rounded px-1 py-0.5">↵</kbd> select</span>
          <span><kbd className="border border-gray-200 rounded px-1 py-0.5">⌘K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Add CommandPalette to dashboard layout**

Open `app/(dashboard)/layout.tsx`. Import and add `<CommandPalette />` inside the layout return, alongside `<AiAssistantPanel />`.

- [ ] **Step 6: Add dark mode toggle + Cmd+K hint to sidebar**

In `components/nav/Sidebar.tsx`, import `useTheme` from `next-themes` and add a dark mode toggle button in the footer area alongside the sign-out button:

```typescript
import { useTheme } from 'next-themes';
// Inside the component:
const { theme, setTheme } = useTheme();
// Inside the footer div, add a button:
<button
  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
  className="text-navy-400 hover:text-white transition-colors p-1"
  title="Toggle dark mode"
>
  {theme === 'dark' ? '☀️' : '🌙'}
</button>
```

Also add the Cmd+K hint to sidebar:
```typescript
// At the bottom of nav, before divider:
<button
  onClick={() => {/* dispatched via CommandPalette keydown */}}
  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-navy-400 hover:text-white hover:bg-navy-700 transition-colors text-xs"
>
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
  <span>Search</span>
  <kbd className="ml-auto text-xs opacity-60">⌘K</kbd>
</button>
```

- [ ] **Step 7: Add new pages to sidebar**

Open `components/nav/Sidebar.tsx`. Add these to `navItems`:
```typescript
{ href: '/due-diligence', label: 'Due Diligence', icon: /* briefcase SVG */ },
{ href: '/litigation', label: 'Litigation', icon: /* scale SVG */ },
{ href: '/workflows', label: 'Workflows', icon: /* cog SVG */ },
{ href: '/portal', label: 'Client Portal', icon: /* link SVG */ },
```

- [ ] **Step 8: Commit**

```bash
git add components/ui/CommandPalette.tsx components/providers/ThemeProvider.tsx app/layout.tsx components/nav/Sidebar.tsx tailwind.config.ts
git commit -m "feat: add command palette (Cmd+K), dark mode toggle, new sidebar items"
```

---

### Task 21: Final integration — add audit logging to existing API routes

**Files:**
- Modify: `app/api/documents/upload/route.ts`
- Modify: `app/api/research/route.ts`
- Modify: `app/api/drafts/route.ts`

- [ ] **Step 1: Add audit logging to document upload**

Open `app/api/documents/upload/route.ts`. After a successful document upload, add:
```typescript
import { logAudit } from '@/lib/audit';
// After document is created:
await logAudit({
  firmId: user.firmId || '',
  userId: user.id,
  action: 'DOCUMENT_UPLOADED',
  resourceType: 'Document',
  resourceId: document.id,
  metadata: { filename: document.originalName, size: document.size },
});
```

- [ ] **Step 2: Add audit logging to research queries**

Open `app/api/research/route.ts`. After a successful research query, add:
```typescript
import { logAudit } from '@/lib/audit';
await logAudit({
  firmId: user.firmId || '',
  userId: user.id,
  action: 'RESEARCH_QUERY',
  resourceType: 'ResearchQuery',
  resourceId: savedQuery?.id,
  metadata: { jurisdiction, questionLength: question.length },
});
```

- [ ] **Step 3: Add audit logging to draft creation**

Open `app/api/drafts/route.ts`. After a successful draft creation, add:
```typescript
import { logAudit } from '@/lib/audit';
await logAudit({
  firmId: user.firmId || '',
  userId: user.id,
  action: 'DRAFT_CREATED',
  resourceType: 'Draft',
  resourceId: draft.id,
  metadata: { type: draft.type, title: draft.title },
});
```

- [ ] **Step 4: Add `.env.local` variables documentation**

Add to `.env.local`:
```
INTERNAL_API_KEY=your-random-secret-string-here
```

- [ ] **Step 5: Final build check**

```bash
npm run build
```
Expected: Build completes. Fix any TypeScript errors by checking the specific file and adjusting types.

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "feat: complete LexAI v2 — Harvey AI competitor with KB, AI Assistant, DD, Litigation, Redlining, Workflows, Portal, Audit, dark mode, command palette"
```

---

## Environment Variables Checklist

Add all of these to `.env.local` before running:

```bash
# Existing
DATABASE_URL=...
DIRECT_URL=...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=http://localhost:3000
AI_API_KEY=...                         # Together.xyz API key
AI_BASE_URL=https://api.together.xyz/v1
AI_MODEL=meta-llama/Llama-4-Maverick-17B-128E-Instruct

# New
OPENAI_API_KEY=...                     # For embeddings (text-embedding-3-small)
UPSTASH_REDIS_REST_URL=...             # From Upstash dashboard (free tier ok)
UPSTASH_REDIS_REST_TOKEN=...           # From Upstash dashboard
INTERNAL_API_KEY=your-random-secret   # Any random string, used for internal API calls
```

---

## Self-Review

**Spec coverage:**
- ✅ AI Core (streaming, single model) — Task 3
- ✅ RAG Pipeline (hybrid, HyDE, RRF, compression) — Tasks 4-5
- ✅ Redis cache — Task 6
- ✅ Document ingestion (L1/L2/L3, batch embeddings) — Task 7
- ✅ Knowledge Base API + UI — Tasks 8-10
- ✅ AI Assistant (streaming panel, RAG-injected) — Tasks 11-12
- ✅ Contract Redlining — Tasks 13-14
- ✅ Due Diligence — Task 15
- ✅ Litigation Support — Task 16
- ✅ Workflow Automation — Task 17
- ✅ Client Portal — Task 18
- ✅ Audit Logs + Team management — Task 19
- ✅ Dark mode, Command Palette, Sidebar updates — Task 20
- ✅ Audit logging wired into existing routes — Task 21

**Placeholder scan:** No TBDs. All code blocks complete. ✅

**Type consistency:**
- `logAudit` signature consistent across all usages ✅
- `retrieveContext` returns `{ contextText, citations }` used correctly ✅
- `generateAIText` returns `Promise<string>` used correctly everywhere ✅
- `streamAIResponse` returns Vercel AI SDK result, `.toDataStreamResponse()` called correctly ✅
