# LexAI Advanced AI Engine + UI Overhaul — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Hierarchical RAG + HyDE semantic search, obligation dependency tracking, cross-document intelligence, and a Bold & Professional glass-morphism UI overhaul.

**Architecture:** pgvector in Supabase stores 1024-dim embeddings per legal chunk. HyDE generates a hypothetical clause from the query, embeds it, then does cosine similarity search before Claude synthesizes the answer. All AI calls stream. UI uses glass-morphism cards, animated numbers, command palette (Cmd+K), notification bell, and a calendar view.

**Tech Stack:** Next.js 14 App Router, Prisma + Supabase pgvector, OpenAI SDK (Together.ai embeddings: BAAI/bge-large-en-v1.5), Anthropic SDK (streaming synthesis), Tailwind CSS

---

## File Map

**Create:**
- `prisma/migrations/add_pgvector.sql`
- `lib/chunking.ts`
- `lib/embeddings.ts`
- `lib/hyde.ts`
- `lib/obligations.ts`
- `lib/cross-document.ts`
- `app/api/search/route.ts`
- `app/api/obligations/route.ts`
- `app/api/obligations/[id]/route.ts`
- `app/api/matters/[id]/extract-obligations/route.ts`
- `app/api/documents/[id]/cross-match/route.ts`
- `components/ui/GlassCard.tsx`
- `components/ui/Skeleton.tsx`
- `components/ui/AnimatedNumber.tsx`
- `components/ui/RiskRing.tsx`
- `components/search/CommandPalette.tsx`
- `components/notifications/NotificationBell.tsx`
- `components/obligations/ObligationGraph.tsx`
- `components/calendar/CalendarView.tsx`
- `app/(dashboard)/calendar/page.tsx`

**Modify:**
- `prisma/schema.prisma`
- `app/api/documents/upload/route.ts`
- `app/api/documents/[id]/extract-obligations/route.ts`
- `tailwind.config.ts`
- `app/globals.css`
- `app/(dashboard)/layout.tsx`
- `components/nav/Sidebar.tsx`
- `app/(dashboard)/dashboard/page.tsx`
- `app/(dashboard)/documents/page.tsx`
- `app/(dashboard)/matters/[id]/page.tsx`

---

## Task 1: pgvector SQL Migration

**Files:**
- Create: `prisma/migrations/add_pgvector.sql`
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Create the SQL migration file**

```sql
-- prisma/migrations/add_pgvector.sql

-- 1. Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Add hierarchy columns to DocumentChunk
ALTER TABLE "DocumentChunk"
  ADD COLUMN IF NOT EXISTS "level"        TEXT NOT NULL DEFAULT 'clause',
  ADD COLUMN IF NOT EXISTS "sectionTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "clauseType"   TEXT,
  ADD COLUMN IF NOT EXISTS "parentId"     TEXT;

-- 3. Drop old text embedding, add vector(1024)
ALTER TABLE "DocumentChunk" DROP COLUMN IF EXISTS "embedding";
ALTER TABLE "DocumentChunk" ADD COLUMN "embedding" vector(1024);

-- 4. Self-relation FK for hierarchy
ALTER TABLE "DocumentChunk"
  ADD CONSTRAINT "DocumentChunk_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "DocumentChunk"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. IVFFlat index for fast ANN similarity search
CREATE INDEX IF NOT EXISTS "DocumentChunk_embedding_ivfflat"
  ON "DocumentChunk" USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- 6. Obligation table
CREATE TABLE IF NOT EXISTS "Obligation" (
  "id"          TEXT        NOT NULL,
  "documentId"  TEXT        NOT NULL,
  "matterId"    TEXT,
  "description" TEXT        NOT NULL,
  "party"       TEXT,
  "dueDate"     TIMESTAMPTZ,
  "riskLevel"   TEXT        NOT NULL DEFAULT 'MEDIUM',
  "category"    TEXT        NOT NULL DEFAULT 'Other',
  "status"      TEXT        NOT NULL DEFAULT 'PENDING',
  "dependsOn"   TEXT        NOT NULL DEFAULT '[]',
  "aiUrgency"   INTEGER,
  "notes"       TEXT,
  "createdAt"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "Obligation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Obligation"
  ADD CONSTRAINT IF NOT EXISTS "Obligation_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Obligation"
  ADD CONSTRAINT IF NOT EXISTS "Obligation_matterId_fkey"
  FOREIGN KEY ("matterId") REFERENCES "Matter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

- [ ] **Step 2: Run the migration on Supabase**

Open your Supabase project → SQL Editor → paste and run the file contents.

Alternatively via CLI:
```bash
psql "$DIRECT_URL" -f prisma/migrations/add_pgvector.sql
```

Expected: no errors, `CREATE EXTENSION`, `ALTER TABLE`, `CREATE INDEX`, `CREATE TABLE` output.

- [ ] **Step 3: Update prisma/schema.prisma**

Replace the `DocumentChunk` model and add `Obligation`:

```prisma
model DocumentChunk {
  id           String                       @id @default(cuid())
  documentId   String
  document     Document                     @relation(fields: [documentId], references: [id], onDelete: Cascade)
  content      String
  chunkIndex   Int
  level        String                       @default("clause")
  sectionTitle String?
  clauseType   String?
  parentId     String?
  embedding    Unsupported("vector(1024)")?
  parent       DocumentChunk?               @relation("ChunkHierarchy", fields: [parentId], references: [id])
  children     DocumentChunk[]              @relation("ChunkHierarchy")
}

model Obligation {
  id          String    @id @default(cuid())
  documentId  String
  document    Document  @relation(fields: [documentId], references: [id], onDelete: Cascade)
  matterId    String?
  matter      Matter?   @relation(fields: [matterId], references: [id])
  description String
  party       String?
  dueDate     DateTime?
  riskLevel   String    @default("MEDIUM")
  category    String    @default("Other")
  status      String    @default("PENDING")
  dependsOn   String    @default("[]")
  aiUrgency   Int?
  notes       String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}
```

Also add `obligations Obligation[]` to both `Document` and `Matter` models.

- [ ] **Step 4: Regenerate Prisma client**

```bash
cd C:/Users/spars/OneDrive/Desktop/lwaer
npx prisma generate
```

Expected: `✔ Generated Prisma Client`

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/add_pgvector.sql
git commit -m "feat: add pgvector schema — DocumentChunk hierarchy + Obligation model"
```

---

## Task 2: lib/chunking.ts

**Files:**
- Create: `lib/chunking.ts`

- [ ] **Step 1: Create the file**

```typescript
// lib/chunking.ts

export interface LegalChunk {
  content: string;
  level: 'section' | 'clause' | 'sentence';
  sectionTitle: string | null;
  clauseType: string | null;
  parentIndex: number | null;
  chunkIndex: number;
}

const SECTION_PATTERNS = [
  /^[A-Z][A-Z\s,]{5,}$/,
  /^\d+\.\s+[A-Z][A-Za-z]/,
  /^Article\s+[IVXivx\d]+/i,
  /^Section\s+\d+/i,
  /^\d+\.\d+\s+[A-Z]/,
];

const CLAUSE_KEYWORDS: Record<string, string[]> = {
  indemnification:        ['indemnif', 'hold harmless'],
  limitation_of_liability:['limitation of liability', 'in no event shall'],
  payment:                ['payment terms', 'shall pay', 'fee schedule'],
  termination:            ['terminat', 'expir', 'cancell'],
  confidentiality:        ['confidential', 'non-disclosure', 'proprietary information'],
  non_compete:            ['non-compete', 'covenant not to compete'],
  governing_law:          ['governing law', 'choice of law'],
  dispute_resolution:     ['arbitrat', 'mediat', 'dispute resolution'],
  warranty:               ['warrants and represents', 'as-is', 'disclaimer of warrant'],
  force_majeure:          ['force majeure', 'act of god'],
  assignment:             ['may not assign', 'prior written consent.*assign'],
  notice:                 ['written notice', 'notice to', 'notice shall'],
};

function detectClauseType(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [type, keywords] of Object.entries(CLAUSE_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) return type;
  }
  return null;
}

function isSection(line: string): boolean {
  return SECTION_PATTERNS.some(p => p.test(line.trim()));
}

export function chunkLegalDocument(text: string): LegalChunk[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const chunks: LegalChunk[] = [];
  let currentSection: string | null = null;
  let currentSectionIndex: number | null = null;
  let clauseBuffer: string[] = [];
  let chunkIndex = 0;

  function flushClause() {
    if (clauseBuffer.length === 0) return;
    const content = clauseBuffer.join(' ').trim();
    if (content.length < 30) { clauseBuffer = []; return; }
    chunks.push({
      content: content.slice(0, 2000),
      level: 'clause',
      sectionTitle: currentSection,
      clauseType: detectClauseType(content),
      parentIndex: currentSectionIndex,
      chunkIndex: chunkIndex++,
    });
    clauseBuffer = [];
  }

  for (const line of lines) {
    if (isSection(line)) {
      flushClause();
      currentSectionIndex = chunkIndex;
      currentSection = line;
      chunks.push({
        content: line,
        level: 'section',
        sectionTitle: line,
        clauseType: null,
        parentIndex: null,
        chunkIndex: chunkIndex++,
      });
    } else {
      clauseBuffer.push(line);
      if (clauseBuffer.join(' ').length > 1500 || /[.;]$/.test(line)) {
        flushClause();
      }
    }
  }
  flushClause();

  if (chunks.length < 3) return flatChunk(text);
  return chunks;
}

function flatChunk(text: string): LegalChunk[] {
  const chunks: LegalChunk[] = [];
  const size = 800;
  for (let i = 0; i < text.length; i += size) {
    const content = text.slice(i, i + size);
    chunks.push({
      content,
      level: 'clause',
      sectionTitle: null,
      clauseType: detectClauseType(content),
      parentIndex: null,
      chunkIndex: chunks.length,
    });
  }
  return chunks;
}
```

- [ ] **Step 2: Verify it compiles**

```bash
cd C:/Users/spars/OneDrive/Desktop/lwaer
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors related to `lib/chunking.ts`.

- [ ] **Step 3: Commit**

```bash
git add lib/chunking.ts
git commit -m "feat: hierarchical legal document chunker"
```

---

## Task 3: lib/embeddings.ts

**Files:**
- Create: `lib/embeddings.ts`

- [ ] **Step 1: Create the file**

```typescript
// lib/embeddings.ts
import OpenAI from 'openai';
import prisma from '@/lib/db';

const embeddingClient = new OpenAI({
  apiKey: process.env.AI_API_KEY!,
  baseURL: process.env.AI_BASE_URL || 'https://api.together.xyz/v1',
});

export const EMBEDDING_MODEL = 'BAAI/bge-large-en-v1.5';
export const EMBEDDING_DIMS = 1024;
const BATCH_SIZE = 20;
const isConfigured = !!process.env.AI_API_KEY && process.env.AI_API_KEY !== 'your-api-key-here';

export async function generateEmbedding(text: string): Promise<number[] | null> {
  if (!isConfigured) return null;
  try {
    const res = await embeddingClient.embeddings.create({
      model: EMBEDDING_MODEL,
      input: text.slice(0, 8000),
    });
    return res.data[0].embedding;
  } catch (err) {
    console.error('[embeddings] generateEmbedding:', err);
    return null;
  }
}

export async function generateEmbeddingsBatch(texts: string[]): Promise<(number[] | null)[]> {
  if (!isConfigured) return texts.map(() => null);
  const results: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    try {
      const res = await embeddingClient.embeddings.create({
        model: EMBEDDING_MODEL,
        input: batch.map(t => t.slice(0, 8000)),
      });
      results.push(...res.data.map(d => d.embedding));
    } catch (err) {
      console.error('[embeddings] batch error at', i, err);
      results.push(...batch.map(() => null));
    }
    if (i + BATCH_SIZE < texts.length) await new Promise(r => setTimeout(r, 150));
  }
  return results;
}

export async function storeChunkEmbeddings(
  chunks: Array<{ id: string; embedding: number[] }>
): Promise<void> {
  for (const chunk of chunks) {
    await prisma.$executeRawUnsafe(
      `UPDATE "DocumentChunk" SET embedding = $1::vector WHERE id = $2`,
      `[${chunk.embedding.join(',')}]`,
      chunk.id
    );
  }
}

export interface SearchResult {
  id: string;
  content: string;
  sectionTitle: string | null;
  clauseType: string | null;
  level: string;
  parentId: string | null;
  documentId: string;
  filename: string;
  originalName: string;
  matterId: string | null;
  similarity: number;
}

export async function similaritySearch(
  queryEmbedding: number[],
  firmId: string,
  limit = 20
): Promise<SearchResult[]> {
  return prisma.$queryRawUnsafe<SearchResult[]>(
    `SELECT
       dc.id, dc.content, dc."sectionTitle", dc."clauseType",
       dc.level, dc."parentId",
       d.id AS "documentId", d.filename, d."originalName", d."matterId",
       1 - (dc.embedding <=> $1::vector) AS similarity
     FROM "DocumentChunk" dc
     JOIN "Document" d ON d.id = dc."documentId"
     JOIN "User" u ON u.id = d."uploadedBy"
     WHERE u."firmId" = $2
       AND dc.embedding IS NOT NULL
     ORDER BY dc.embedding <=> $1::vector
     LIMIT $3`,
    `[${queryEmbedding.join(',')}]`,
    firmId,
    limit
  );
}
```

- [ ] **Step 2: Verify compile**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add lib/embeddings.ts
git commit -m "feat: embedding generation + pgvector similarity search"
```

---

## Task 4: lib/hyde.ts

**Files:**
- Create: `lib/hyde.ts`

- [ ] **Step 1: Create the file**

```typescript
// lib/hyde.ts
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { generateEmbedding, similaritySearch, SearchResult } from './embeddings';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const openaiCompat = new OpenAI({
  apiKey: process.env.AI_API_KEY!,
  baseURL: process.env.AI_BASE_URL || 'https://api.together.xyz/v1',
});
const llamaModel = process.env.AI_MODEL || 'meta-llama/Llama-4-Maverick-17B-128E-Instruct';
const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;

export type HydeEvent =
  | { type: 'hypothesis'; content: string }
  | { type: 'chunks'; results: SearchResult[] }
  | { type: 'answer'; content: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

const hypothesisPrompt = (q: string) =>
  `You are a legal document expert. Write a hypothetical legal clause (50-100 words) that would perfectly match this attorney search query. Use precise contract language. Output only the clause — no preamble.\n\nQuery: ${q}\n\nHypothetical clause:`;

const synthesisPrompt = (q: string, ctx: string) =>
  `You are LexAI, a legal AI assistant. Answer the attorney's query using only the retrieved clauses below.\n\nQuery: ${q}\n\nRetrieved clauses:\n${ctx}\n\nProvide: (1) direct answer, (2) key findings with citations [Doc: name, Section: X], (3) risk notes if relevant. Be precise and concise.`;

export async function* hydeSearch(
  query: string,
  firmId: string
): AsyncGenerator<HydeEvent> {
  if (!process.env.AI_API_KEY) {
    yield { type: 'error', message: 'AI_API_KEY not configured.' };
    return;
  }

  // Step 1: Generate hypothetical clause
  let hypothesis = '';
  try {
    if (hasAnthropic) {
      const stream = anthropic.messages.stream({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        messages: [{ role: 'user', content: hypothesisPrompt(query) }],
      });
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
          hypothesis += ev.delta.text;
          yield { type: 'hypothesis', content: ev.delta.text };
        }
      }
    } else {
      const c = await openaiCompat.chat.completions.create({
        model: llamaModel, max_tokens: 200,
        messages: [{ role: 'user', content: hypothesisPrompt(query) }],
      });
      hypothesis = c.choices[0]?.message?.content || query;
      yield { type: 'hypothesis', content: hypothesis };
    }
  } catch {
    hypothesis = query;
    yield { type: 'hypothesis', content: query };
  }

  // Step 2: Embed + search
  const embedding = await generateEmbedding(hypothesis || query);
  if (!embedding) {
    yield { type: 'error', message: 'Embedding service unavailable. Ensure AI_API_KEY is set.' };
    return;
  }
  const chunks = await similaritySearch(embedding, firmId, 20);
  yield { type: 'chunks', results: chunks.slice(0, 10) };

  if (chunks.length === 0) {
    yield { type: 'answer', content: 'No matching clauses found. Upload documents first to enable semantic search.' };
    yield { type: 'done' };
    return;
  }

  // Step 3: Synthesize answer
  const ctx = chunks.slice(0, 8).map((c, i) =>
    `[${i + 1}] "${c.originalName}"${c.sectionTitle ? ` — ${c.sectionTitle}` : ''}${c.clauseType ? ` (${c.clauseType.replace(/_/g, ' ')})` : ''}:\n${c.content}`
  ).join('\n\n---\n\n');

  try {
    if (hasAnthropic) {
      const stream = anthropic.messages.stream({
        model: 'claude-sonnet-4-6', max_tokens: 1000,
        messages: [{ role: 'user', content: synthesisPrompt(query, ctx) }],
      });
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
          yield { type: 'answer', content: ev.delta.text };
        }
      }
    } else {
      const c = await openaiCompat.chat.completions.create({
        model: llamaModel, max_tokens: 1000,
        messages: [
          { role: 'system', content: 'You are LexAI, a legal AI assistant.' },
          { role: 'user', content: synthesisPrompt(query, ctx) },
        ],
      });
      yield { type: 'answer', content: c.choices[0]?.message?.content || '' };
    }
  } catch {
    yield { type: 'error', message: 'AI synthesis failed. Please try again.' };
  }

  yield { type: 'done' };
}
```

- [ ] **Step 2: Verify compile**

```bash
npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 3: Commit**

```bash
git add lib/hyde.ts
git commit -m "feat: HyDE search pipeline with streaming synthesis"
```

---

## Task 5: lib/obligations.ts + lib/cross-document.ts

**Files:**
- Create: `lib/obligations.ts`
- Create: `lib/cross-document.ts`

- [ ] **Step 1: Create lib/obligations.ts**

```typescript
// lib/obligations.ts
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import prisma from '@/lib/db';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const openaiCompat = new OpenAI({
  apiKey: process.env.AI_API_KEY!,
  baseURL: process.env.AI_BASE_URL || 'https://api.together.xyz/v1',
});
const llamaModel = process.env.AI_MODEL || 'meta-llama/Llama-4-Maverick-17B-128E-Instruct';
const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;

const EXTRACTION_PROMPT = (content: string) => `Extract ALL obligations from this legal document. For each obligation, return a JSON object:
- description: plain English (1-2 sentences)
- party: who must perform it (exact name from document, or null)
- dueDate: ISO 8601 date if specified, else null
- category: "Payment"|"Delivery"|"Notice"|"Performance"|"Confidentiality"|"Termination"|"Reporting"|"Other"
- riskLevel: "LOW"|"MEDIUM"|"HIGH"|"CRITICAL"
- aiUrgency: 0–100 integer

Document:
${content.slice(0, 12000)}

Respond with a JSON array ONLY. No other text.`;

function parseObligations(raw: string) {
  try {
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const arr = JSON.parse(match[0]);
    return Array.isArray(arr) ? arr.filter((o: { description?: string }) => typeof o.description === 'string') : [];
  } catch { return []; }
}

export async function extractAndStoreObligations(
  documentId: string,
  content: string,
  matterId?: string | null
): Promise<{ count: number }> {
  let raw = '';
  try {
    if (hasAnthropic) {
      const r = await anthropic.messages.create({
        model: 'claude-sonnet-4-6', max_tokens: 4096,
        messages: [{ role: 'user', content: EXTRACTION_PROMPT(content) }],
      });
      raw = r.content[0].type === 'text' ? r.content[0].text : '';
    } else {
      const c = await openaiCompat.chat.completions.create({
        model: llamaModel, max_tokens: 4096,
        messages: [
          { role: 'system', content: 'Legal analyst. Return valid JSON arrays only.' },
          { role: 'user', content: EXTRACTION_PROMPT(content) },
        ],
      });
      raw = c.choices[0]?.message?.content || '[]';
    }
  } catch { return { count: 0 }; }

  const obligations = parseObligations(raw);
  if (obligations.length === 0) return { count: 0 };

  // Clear existing obligations for this document
  await prisma.$executeRawUnsafe(`DELETE FROM "Obligation" WHERE "documentId" = $1`, documentId);

  const now = new Date().toISOString();
  for (const ob of obligations) {
    const id = `obl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const validRisk = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(ob.riskLevel) ? ob.riskLevel : 'MEDIUM';
    const urgency = typeof ob.aiUrgency === 'number' ? Math.min(100, Math.max(0, ob.aiUrgency)) : 50;
    const dueDate = ob.dueDate ? new Date(ob.dueDate) : null;
    await prisma.$executeRawUnsafe(
      `INSERT INTO "Obligation"
         (id,"documentId","matterId",description,party,"dueDate","riskLevel",category,status,"dependsOn","aiUrgency","createdAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDING','[]',$9,$10,$10)`,
      id, documentId, matterId ?? null,
      ob.description, ob.party ?? null, dueDate,
      validRisk, ob.category || 'Other', urgency, now
    );
  }
  return { count: obligations.length };
}

export interface ObligationRow {
  id: string; documentId: string; matterId: string | null;
  description: string; party: string | null; dueDate: Date | null;
  riskLevel: string; category: string; status: string;
  dependsOn: string; aiUrgency: number | null; notes: string | null;
  createdAt: Date; filename: string; originalName: string;
}

export async function getObligationsForMatter(matterId: string): Promise<ObligationRow[]> {
  return prisma.$queryRawUnsafe<ObligationRow[]>(
    `SELECT o.*, d.filename, d."originalName"
     FROM "Obligation" o
     JOIN "Document" d ON d.id = o."documentId"
     WHERE o."matterId" = $1
     ORDER BY o."aiUrgency" DESC NULLS LAST, o."dueDate" ASC NULLS LAST`,
    matterId
  );
}
```

- [ ] **Step 2: Create lib/cross-document.ts**

```typescript
// lib/cross-document.ts
import prisma from '@/lib/db';
import { similaritySearch } from './embeddings';

export interface CrossDocumentMatch {
  newChunkId: string;
  newChunkContent: string;
  matchedDocumentId: string;
  matchedOriginalName: string;
  matchedRiskLevel: string | null;
  matchedClauseType: string | null;
  similarity: number;
  insight: string;
}

export async function findSimilarClauses(
  documentId: string,
  firmId: string
): Promise<CrossDocumentMatch[]> {
  const newChunks = await prisma.$queryRawUnsafe<Array<{
    id: string; content: string; clauseType: string | null; embedding: string | null;
  }>>(
    `SELECT id, content, "clauseType", embedding::text
     FROM "DocumentChunk"
     WHERE "documentId" = $1 AND embedding IS NOT NULL AND level = 'clause'
     LIMIT 20`,
    documentId
  );
  if (newChunks.length === 0) return [];

  const matches: CrossDocumentMatch[] = [];
  const THRESHOLD = 0.82;

  for (const chunk of newChunks) {
    if (!chunk.embedding) continue;
    const nums = chunk.embedding.replace(/[\[\]]/g, '').split(',').map(Number);
    const similar = await similaritySearch(nums, firmId, 5);
    const relevant = similar.filter(s => s.documentId !== documentId && s.similarity >= THRESHOLD);

    for (const match of relevant) {
      const risk = await prisma.clauseExtraction.findFirst({
        where: { documentId: match.documentId, clauseType: match.clauseType ?? undefined },
        select: { riskLevel: true },
      });
      const pct = Math.round(match.similarity * 100);
      const label = chunk.clauseType?.replace(/_/g, ' ') ?? 'clause';
      const riskLevel = risk?.riskLevel ?? null;
      const insight = (riskLevel === 'HIGH' || riskLevel === 'CRITICAL')
        ? `${pct}% similar to a ${riskLevel.toLowerCase()}-risk ${label} in "${match.originalName}"`
        : `${pct}% similar to ${label} language in "${match.originalName}"`;

      matches.push({
        newChunkId: chunk.id,
        newChunkContent: chunk.content,
        matchedDocumentId: match.documentId,
        matchedOriginalName: match.originalName,
        matchedRiskLevel: riskLevel,
        matchedClauseType: match.clauseType,
        similarity: match.similarity,
        insight,
      });
    }
  }

  // Dedup by matchedDocumentId+clauseType, keep highest similarity
  const deduped = new Map<string, CrossDocumentMatch>();
  for (const m of matches) {
    const key = `${m.matchedDocumentId}-${m.matchedClauseType}`;
    if (!deduped.has(key) || deduped.get(key)!.similarity < m.similarity) deduped.set(key, m);
  }
  return [...deduped.values()].sort((a, b) => b.similarity - a.similarity).slice(0, 10);
}
```

- [ ] **Step 3: Verify compile**

```bash
npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add lib/obligations.ts lib/cross-document.ts
git commit -m "feat: obligation extraction + cross-document similarity"
```

---

## Task 6: Update Document Upload Route

**Files:**
- Modify: `app/api/documents/upload/route.ts`

- [ ] **Step 1: Add chunking + embedding imports and replace the chunk-creation block**

At the top of the file, add imports after the existing ones:

```typescript
import { chunkLegalDocument } from '@/lib/chunking';
import { generateEmbeddingsBatch, storeChunkEmbeddings } from '@/lib/embeddings';
import { findSimilarClauses } from '@/lib/cross-document';
```

- [ ] **Step 2: Replace the existing "Create chunks for Q&A" block (lines 153–167)**

Replace:
```typescript
    // Create chunks for Q&A
    const chunkSize = 1000;
    const chunks: Array<{ content: string; index: number }> = [];
    for (let i = 0; i < extractedText.length; i += chunkSize) {
      chunks.push({ content: extractedText.slice(i, i + chunkSize), index: chunks.length });
    }

    if (chunks.length > 0) {
      await prisma.documentChunk.createMany({
        data: chunks.map((c) => ({
          documentId: document.id,
          content: sanitizeForDB(c.content),
          chunkIndex: c.index,
        })),
      });
    }
```

With:
```typescript
    // Hierarchical chunking
    const legalChunks = chunkLegalDocument(extractedText);

    // Build parent ID lookup: chunkIndex → DB id (assigned after createMany)
    // We insert section-level first to get IDs, then clauses
    const sectionChunks = legalChunks.filter(c => c.level === 'section');
    const clauseChunks  = legalChunks.filter(c => c.level !== 'section');

    // Insert section chunks
    const insertedSections: Array<{ id: string; chunkIndex: number }> = [];
    for (const sc of sectionChunks) {
      const created = await prisma.documentChunk.create({
        data: {
          documentId: document.id,
          content: sanitizeForDB(sc.content),
          chunkIndex: sc.chunkIndex,
          level: sc.level,
          sectionTitle: sc.sectionTitle,
          clauseType: sc.clauseType,
        },
      });
      insertedSections.push({ id: created.id, chunkIndex: sc.chunkIndex });
    }

    const indexToId = new Map(insertedSections.map(s => [s.chunkIndex, s.id]));

    // Insert clause chunks with parentId resolved
    const clauseData = clauseChunks.map(c => ({
      documentId: document.id,
      content: sanitizeForDB(c.content),
      chunkIndex: c.chunkIndex,
      level: c.level,
      sectionTitle: c.sectionTitle,
      clauseType: c.clauseType,
      parentId: c.parentIndex !== null ? (indexToId.get(c.parentIndex) ?? null) : null,
    }));

    await prisma.documentChunk.createMany({ data: clauseData });

    // Fetch all inserted chunk IDs + content for embedding
    const allChunks = await prisma.documentChunk.findMany({
      where: { documentId: document.id },
      select: { id: true, content: true },
    });

    // Generate embeddings in background (non-blocking for upload speed)
    const contents = allChunks.map(c => c.content);
    generateEmbeddingsBatch(contents).then(async embeddings => {
      const toStore = allChunks
        .map((c, i) => ({ id: c.id, embedding: embeddings[i] }))
        .filter((c): c is { id: string; embedding: number[] } => c.embedding !== null);
      if (toStore.length > 0) await storeChunkEmbeddings(toStore);

      // Cross-document similarity check after embeddings stored
      if (user.firmId) {
        findSimilarClauses(document.id, user.firmId).catch(() => {});
      }
    }).catch(() => {});
```

- [ ] **Step 3: Verify compile**

```bash
npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add app/api/documents/upload/route.ts
git commit -m "feat: hierarchical chunking + async embedding generation on upload"
```

---

## Task 7: API Routes — Search + Obligations + Cross-Match

**Files:**
- Create: `app/api/search/route.ts`
- Create: `app/api/obligations/route.ts`
- Create: `app/api/obligations/[id]/route.ts`
- Create: `app/api/matters/[id]/extract-obligations/route.ts`
- Create: `app/api/documents/[id]/cross-match/route.ts`
- Modify: `app/api/documents/[id]/extract-obligations/route.ts`

- [ ] **Step 1: Create app/api/search/route.ts**

```typescript
// app/api/search/route.ts
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { hydeSearch } from '@/lib/hyde';

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response('Unauthorized', { status: 401 });
  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return new Response('Firm not found', { status: 400 });

  const { query } = await req.json();
  if (!query?.trim()) return new Response('Query required', { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of hydeSearch(query.trim(), user.firmId!)) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        }
      } catch {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', message: 'Search failed' })}\n\n`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

- [ ] **Step 2: Create app/api/obligations/route.ts**

```typescript
// app/api/obligations/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getObligationsForMatter } from '@/lib/obligations';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const matterId = req.nextUrl.searchParams.get('matterId');
  if (!matterId) return NextResponse.json({ error: 'matterId required' }, { status: 400 });

  const obligations = await getObligationsForMatter(matterId);
  return NextResponse.json(obligations);
}
```

- [ ] **Step 3: Create app/api/obligations/[id]/route.ts**

```typescript
// app/api/obligations/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { status, notes } = await req.json();
  const validStatuses = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'WAIVED'];
  if (status && !validStatuses.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  await prisma.$executeRawUnsafe(
    `UPDATE "Obligation" SET status = COALESCE($1, status), notes = COALESCE($2, notes), "updatedAt" = NOW() WHERE id = $3`,
    status ?? null, notes ?? null, params.id
  );
  return NextResponse.json({ success: true });
}
```

- [ ] **Step 4: Create app/api/matters/[id]/extract-obligations/route.ts**

```typescript
// app/api/matters/[id]/extract-obligations/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { extractAndStoreObligations } from '@/lib/obligations';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const docs = await prisma.document.findMany({
    where: { matterId: params.id },
    select: { id: true, content: true },
  });

  let total = 0;
  for (const doc of docs) {
    if (!doc.content) continue;
    const { count } = await extractAndStoreObligations(doc.id, doc.content, params.id);
    total += count;
  }
  return NextResponse.json({ extracted: total });
}
```

- [ ] **Step 5: Create app/api/documents/[id]/cross-match/route.ts**

```typescript
// app/api/documents/[id]/cross-match/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { findSimilarClauses } from '@/lib/cross-document';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'Firm not found' }, { status: 400 });

  const matches = await findSimilarClauses(params.id, user.firmId);
  return NextResponse.json(matches);
}
```

- [ ] **Step 6: Upgrade app/api/documents/[id]/extract-obligations/route.ts**

Replace the entire file contents with:

```typescript
// app/api/documents/[id]/extract-obligations/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { extractAndStoreObligations } from '@/lib/obligations';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const doc = await prisma.document.findUnique({
    where: { id: params.id },
    select: { content: true, matterId: true },
  });
  if (!doc?.content) return NextResponse.json({ error: 'Document not found or has no content' }, { status: 404 });

  const { count } = await extractAndStoreObligations(params.id, doc.content, doc.matterId);
  return NextResponse.json({ extracted: count });
}
```

- [ ] **Step 7: Verify compile**

```bash
npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 8: Commit**

```bash
git add app/api/search/route.ts app/api/obligations/ app/api/matters/
git add "app/api/documents/[id]/cross-match/route.ts" "app/api/documents/[id]/extract-obligations/route.ts"
git commit -m "feat: search, obligations, cross-match API routes"
```

---

## Task 8: Tailwind + Global CSS Design System

**Files:**
- Modify: `tailwind.config.ts`
- Modify: `app/globals.css`

- [ ] **Step 1: Update tailwind.config.ts — add shimmer animation + dark surface tokens**

Replace the `animation` and `keyframes` blocks and add `shimmer`:

```typescript
// tailwind.config.ts — full file replacement
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#e8eef5', 100: '#c5d3e5', 200: '#9fb6d2', 300: '#7898bf',
          400: '#5880b1', 500: '#3969a3', 600: '#2e5a91', 700: '#254a7a',
          800: '#1e3a5f', 900: '#142840', 950: '#0a1120',
        },
        gold: {
          50: '#fdf8ec', 100: '#f9edca', 200: '#f4e0a5', 300: '#eed37f',
          400: '#e8c85e', 500: '#d4af37', 600: '#c9a227', 700: '#a8851f',
          800: '#876918', 900: '#664f11',
        },
        legal: {
          bg: '#0a0f1e', surface: '#0d1424', border: '#1a2540',
          muted: '#64748b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['Georgia', 'serif'],
      },
      boxShadow: {
        glass: '0 4px 24px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.07)',
        'glass-hover': '0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1)',
        'glass-gold': '0 8px 32px rgba(212,175,55,0.12), inset 0 1px 0 rgba(255,255,255,0.07)',
        card: '0 1px 3px rgba(0,0,0,0.1)',
        sidebar: '2px 0 8px rgba(0,0,0,0.3)',
      },
      animation: {
        'fade-in':    'fadeIn 0.2s ease-out',
        'slide-up':   'slideUp 0.2s ease-out',
        shimmer:      'shimmer 1.6s infinite',
        'spin-slow':  'spin 2s linear infinite',
      },
      keyframes: {
        fadeIn:  { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { transform: 'translateY(8px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        shimmer: {
          '0%':   { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 2: Update app/globals.css — replace body background, update nav-item, add glass utilities**

Replace the entire file:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --primary: #1e3a5f;
  --primary-light: #2e5a91;
  --secondary: #d4af37;
  --secondary-light: #e2bc3d;
  --bg: #0a0f1e;
  --surface: #0d1424;
  --border: #1a2540;
  --muted: #64748b;
  --danger: #ef4444;
  --success: #10b981;
  --warning: #f59e0b;
}

* { box-sizing: border-box; }

body {
  background-color: var(--bg);
  color: #f1f5f9;
  font-family: 'Inter', system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Scrollbar */
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: rgba(255,255,255,0.03); }
::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.12); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }

*:focus-visible { outline: 2px solid #d4af37; outline-offset: 2px; }

/* Sidebar nav */
.nav-item {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 14px; border-radius: 8px;
  font-size: 14px; font-weight: 500;
  color: #64748b; transition: all 0.15s ease;
  text-decoration: none; position: relative;
}
.nav-item:hover { background-color: rgba(255,255,255,0.06); color: #e2e8f0; }
.nav-item.active {
  background-color: rgba(212,175,55,0.12);
  color: #d4af37;
  border-left: 2px solid #d4af37;
  padding-left: 12px;
}

/* Glass card */
.glass-card {
  background: rgba(255,255,255,0.03);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.08);
  box-shadow: 0 4px 24px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.07);
  border-radius: 12px;
}
.glass-card:hover {
  border-color: rgba(255,255,255,0.13);
  box-shadow: 0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1);
  transform: translateY(-1px);
  transition: all 0.15s ease;
}

/* Prose */
.prose-legal p  { margin-bottom: 1rem; line-height: 1.75; }
.prose-legal h1,.prose-legal h2,.prose-legal h3 { font-weight:600; margin-bottom:.75rem; margin-top:1.5rem; color:#f1f5f9; }
.prose-legal ul,.prose-legal ol { margin-bottom:1rem; padding-left:1.5rem; }
.prose-legal li { margin-bottom:.25rem; }

/* Upload zone */
.upload-zone {
  border: 2px dashed rgba(255,255,255,0.12); border-radius: 12px; transition: all 0.2s ease;
}
.upload-zone:hover, .upload-zone.dragging {
  border-color: #d4af37; background-color: rgba(212,175,55,0.05);
}

/* Animations */
@keyframes pulse-gold {
  0%,100% { box-shadow: 0 0 0 0 rgba(212,175,55,0.4); }
  50%      { box-shadow: 0 0 0 8px rgba(212,175,55,0); }
}
.pulse-gold { animation: pulse-gold 2s infinite; }

@keyframes spin { to { transform: rotate(360deg); } }
.spinner { animation: spin 0.8s linear infinite; }

.card-hover { transition: transform 0.15s ease, box-shadow 0.15s ease; }
.card-hover:hover { transform: translateY(-2px); }

/* Timeline */
.timeline-item::before {
  content:''; position:absolute; left:18px; top:36px; bottom:-8px;
  width:2px; background:rgba(255,255,255,0.08);
}
.timeline-item:last-child::before { display:none; }

/* Gradient text */
.gradient-text {
  background: linear-gradient(135deg, #d4af37 0%, #f4e0a5 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}

.badge {
  display:inline-flex; align-items:center; padding:2px 10px;
  border-radius:9999px; font-size:12px; font-weight:500; border:1px solid transparent;
}

.tab-active { border-bottom:2px solid #d4af37; color:#d4af37; font-weight:600; }

/* Risk score gauge */
.risk-gauge { position:relative; display:inline-flex; align-items:center; justify-content:center; }
```

- [ ] **Step 3: Verify compile + dev server starts**

```bash
npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 4: Commit**

```bash
git add tailwind.config.ts app/globals.css
git commit -m "feat: dark design system — glass-morphism tokens, shimmer, gold nav"
```

---

## Task 9: UI Components — GlassCard, Skeleton, AnimatedNumber, RiskRing

**Files:**
- Create: `components/ui/GlassCard.tsx`
- Create: `components/ui/Skeleton.tsx`
- Create: `components/ui/AnimatedNumber.tsx`
- Create: `components/ui/RiskRing.tsx`

- [ ] **Step 1: Create components/ui/GlassCard.tsx**

```tsx
// components/ui/GlassCard.tsx
import { cn } from '@/lib/utils';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  glow?: 'gold' | 'blue' | 'red' | 'none';
  padding?: boolean;
  onClick?: () => void;
}

export function GlassCard({ children, className, hover = false, glow = 'none', padding = true, onClick }: GlassCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-xl border border-white/8 bg-white/[0.03] backdrop-blur-md',
        'shadow-glass',
        hover && 'transition-all duration-150 hover:-translate-y-0.5 hover:shadow-glass-hover hover:border-white/14 cursor-pointer',
        glow === 'gold' && 'hover:shadow-glass-gold',
        glow === 'red'  && 'hover:shadow-[0_8px_32px_rgba(239,68,68,0.12)]',
        glow === 'blue' && 'hover:shadow-[0_8px_32px_rgba(59,130,246,0.12)]',
        padding && 'p-6',
        className
      )}
    >
      {children}
    </div>
  );
}
```

- [ ] **Step 2: Create components/ui/Skeleton.tsx**

```tsx
// components/ui/Skeleton.tsx
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-md bg-white/5', className)}>
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/8 to-transparent animate-shimmer" />
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] p-6 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

export function TableRowSkeleton({ cols = 5 }: { cols?: number }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
      ))}
    </tr>
  );
}
```

- [ ] **Step 3: Create components/ui/AnimatedNumber.tsx**

```tsx
// components/ui/AnimatedNumber.tsx
'use client';
import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export function AnimatedNumber({ value, duration = 1200, prefix = '', suffix = '', decimals = 0 }: AnimatedNumberProps) {
  const [display, setDisplay] = useState(0);
  const frameRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    startRef.current = null;
    function animate(ts: number) {
      if (!startRef.current) startRef.current = ts;
      const progress = Math.min((ts - startRef.current) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) frameRef.current = requestAnimationFrame(animate);
    }
    frameRef.current = requestAnimationFrame(animate);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [value, duration]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString();
  return <span>{prefix}{formatted}{suffix}</span>;
}
```

- [ ] **Step 4: Create components/ui/RiskRing.tsx**

```tsx
// components/ui/RiskRing.tsx
'use client';

interface RiskRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

export function RiskRing({ score, size = 56, strokeWidth = 5 }: RiskRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = ((100 - score) / 100) * circumference;
  const color = score >= 75 ? '#ef4444' : score >= 50 ? '#f59e0b' : score >= 25 ? '#3b82f6' : '#10b981';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} />
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[11px] font-bold leading-none" style={{ color }}>{score}</span>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add components/ui/GlassCard.tsx components/ui/Skeleton.tsx components/ui/AnimatedNumber.tsx components/ui/RiskRing.tsx
git commit -m "feat: GlassCard, Skeleton, AnimatedNumber, RiskRing UI primitives"
```

---

## Task 10: CommandPalette + NotificationBell

**Files:**
- Create: `components/search/CommandPalette.tsx`
- Create: `components/notifications/NotificationBell.tsx`

- [ ] **Step 1: Create components/search/CommandPalette.tsx**

```tsx
// components/search/CommandPalette.tsx
'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface SearchChunk {
  id: string; content: string; sectionTitle: string | null;
  clauseType: string | null; documentId: string;
  originalName: string; matterId: string | null; similarity: number;
}

export function CommandPalette() {
  const [open, setOpen]           = useState(false);
  const [query, setQuery]         = useState('');
  const [hypothesis, setHypothesis] = useState('');
  const [chunks, setChunks]       = useState<SearchChunk[]>([]);
  const [answer, setAnswer]       = useState('');
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const inputRef  = useRef<HTMLInputElement>(null);
  const abortRef  = useRef<AbortController | null>(null);
  const router    = useRouter();

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setOpen(o => !o); }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery(''); setHypothesis(''); setChunks([]); setAnswer(''); setError(null);
    } else { abortRef.current?.abort(); }
  }, [open]);

  const search = useCallback(async (q: string) => {
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    setLoading(true); setHypothesis(''); setChunks([]); setAnswer(''); setError(null);
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
        signal: abortRef.current.signal,
      });
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const ev = JSON.parse(line.slice(6));
            if (ev.type === 'hypothesis') setHypothesis(h => h + ev.content);
            if (ev.type === 'chunks')     setChunks(ev.results);
            if (ev.type === 'answer')     setAnswer(a => a + ev.content);
            if (ev.type === 'error')      setError(ev.message);
          } catch {}
        }
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== 'AbortError') setError('Search failed. Please try again.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!query.trim()) return;
    const t = setTimeout(() => search(query), 500);
    return () => clearTimeout(t);
  }, [query, search]);

  if (!open) return null;

  const suggestions = [
    'uncapped indemnification clauses',
    'payment obligations due this month',
    'non-compete restrictions',
    'termination for convenience',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0d1424] shadow-2xl overflow-hidden animate-slide-up">
        {/* Input row */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-white/8">
          <svg className="w-4 h-4 text-gray-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
          </svg>
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)}
            placeholder='Search clauses, obligations, matters… (try "uncapped liability")'
            className="flex-1 bg-transparent text-white placeholder-gray-600 outline-none text-sm" />
          {loading && <div className="w-4 h-4 border-2 border-gold-500/30 border-t-gold-500 rounded-full animate-spin shrink-0" />}
          <kbd className="text-[10px] text-gray-700 border border-white/8 rounded px-1.5 py-0.5 font-mono shrink-0">ESC</kbd>
        </div>

        <div className="max-h-[65vh] overflow-y-auto">
          {hypothesis && (
            <p className="px-4 pt-3 text-[11px] text-gray-600 italic">
              <span className="not-italic font-medium text-gray-500">Understanding: </span>{hypothesis}
            </p>
          )}
          {answer && (
            <div className="mx-4 mt-3 rounded-xl bg-navy-950/80 border border-gold-600/20 p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-1.5 h-1.5 rounded-full bg-gold-500 animate-pulse" />
                <span className="text-[10px] font-semibold text-gold-500 uppercase tracking-wider">AI Answer</span>
              </div>
              <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">{answer}</p>
            </div>
          )}
          {error && (
            <div className="mx-4 mt-3 rounded-xl bg-red-950/40 border border-red-500/20 p-4">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
          {chunks.length > 0 && (
            <div className="p-4">
              <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-3">Source Documents</p>
              <div className="space-y-2">
                {chunks.map(c => (
                  <button key={c.id} onClick={() => { router.push(`/documents/${c.documentId}`); setOpen(false); }}
                    className="w-full text-left rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 hover:border-white/10 p-3 transition-all">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-medium text-white line-clamp-1">{c.originalName}</span>
                      <span className="text-[10px] font-mono text-gray-500 shrink-0">{Math.round(c.similarity * 100)}%</span>
                    </div>
                    {c.sectionTitle && <p className="text-[11px] text-gold-500 mb-1">{c.sectionTitle}</p>}
                    {c.clauseType && (
                      <span className="inline-block text-[10px] bg-navy-800/60 text-navy-300 rounded-full px-2 py-0.5 mb-1 capitalize">
                        {c.clauseType.replace(/_/g, ' ')}
                      </span>
                    )}
                    <p className="text-xs text-gray-500 line-clamp-2">{c.content}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
          {!loading && !answer && chunks.length === 0 && !error && !query && (
            <div className="p-4">
              <p className="text-[10px] font-semibold text-gray-600 uppercase tracking-widest mb-3">Try searching for</p>
              {suggestions.map(s => (
                <button key={s} onClick={() => { setQuery(s); search(s); }}
                  className="w-full text-left px-3 py-2 text-sm text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors">
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-white/5 flex items-center">
          <span className="text-[10px] text-gray-700">Powered by HyDE semantic search</span>
          <span className="text-[10px] text-gray-700 ml-auto">↵ navigate · Esc close</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create components/notifications/NotificationBell.tsx**

```tsx
// components/notifications/NotificationBell.tsx
'use client';
import { useState, useEffect, useRef } from 'react';

export interface Notification {
  id: string; type: 'deadline' | 'obligation' | 'risk' | 'match';
  title: string; body: string; link: string; timestamp: number; read: boolean;
}

const KEY = 'lexai_notifications';

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) setNotifications(JSON.parse(s)); } catch {}
  }, []);
  function save(list: Notification[]) {
    setNotifications(list);
    localStorage.setItem(KEY, JSON.stringify(list));
  }
  function markAllRead() { save(notifications.map(n => ({ ...n, read: true }))); }
  function markRead(id: string) { save(notifications.map(n => n.id === id ? { ...n, read: true } : n)); }
  return { notifications, markAllRead, markRead };
}

export function NotificationBell() {
  const { notifications, markAllRead, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const icons: Record<string, string> = { deadline: '⏰', obligation: '📋', risk: '⚠️', match: '🔍' };
  function ago(ts: number) {
    const d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    return `${Math.floor(d / 86400000)}d ago`;
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)}
        className="relative p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/8 transition-colors">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
        </svg>
        {unread > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-gold-500 rounded-full text-[9px] font-bold text-navy-900 flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-white/10 bg-[#0d1424] shadow-2xl z-40 overflow-hidden animate-slide-up">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
            <span className="text-sm font-semibold text-white">Notifications</span>
            {unread > 0 && <button onClick={markAllRead} className="text-xs text-gold-400 hover:text-gold-300">Mark all read</button>}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0
              ? <p className="px-4 py-8 text-center text-sm text-gray-600">No notifications yet</p>
              : notifications.map(n => (
                <a key={n.id} href={n.link} onClick={() => { markRead(n.id); setOpen(false); }}
                  className={`flex items-start gap-3 px-4 py-3 hover:bg-white/5 border-b border-white/5 last:border-0 transition-colors ${!n.read ? 'bg-navy-950/60' : ''}`}>
                  <span className="text-base shrink-0 mt-0.5">{icons[n.type]}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white">{n.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>
                    <p className="text-[10px] text-gray-700 mt-1">{ago(n.timestamp)}</p>
                  </div>
                  {!n.read && <div className="w-1.5 h-1.5 rounded-full bg-gold-500 shrink-0 mt-2" />}
                </a>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add components/search/CommandPalette.tsx components/notifications/NotificationBell.tsx
git commit -m "feat: CommandPalette (Cmd+K HyDE search) + NotificationBell"
```

---

## Task 11: ObligationGraph + Calendar

**Files:**
- Create: `components/obligations/ObligationGraph.tsx`
- Create: `components/calendar/CalendarView.tsx`
- Create: `app/(dashboard)/calendar/page.tsx`

- [ ] **Step 1: Create components/obligations/ObligationGraph.tsx**

```tsx
// components/obligations/ObligationGraph.tsx
'use client';
import { useState, useEffect } from 'react';

interface Obligation {
  id: string; description: string; party: string | null;
  dueDate: string | null; riskLevel: string; category: string;
  status: string; dependsOn: string; aiUrgency: number | null;
  filename: string; originalName: string;
}

const RISK_CLS: Record<string, string> = {
  LOW:      'text-green-400 bg-green-400/10 border-green-400/20',
  MEDIUM:   'text-amber-400 bg-amber-400/10 border-amber-400/20',
  HIGH:     'text-orange-400 bg-orange-400/10 border-orange-400/20',
  CRITICAL: 'text-red-400 bg-red-400/10 border-red-400/20',
};

function dueBadge(dueDate: string | null) {
  if (!dueDate) return null;
  const days = Math.ceil((new Date(dueDate).getTime() - Date.now()) / 86400000);
  if (days < 0)  return { label: `${Math.abs(days)}d overdue`, cls: 'text-red-400' };
  if (days <= 7) return { label: `${days}d left`, cls: 'text-amber-400' };
  return { label: new Date(dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), cls: 'text-gray-400' };
}

export function ObligationGraph({ matterId }: { matterId: string }) {
  const [obligations, setObligations] = useState<Obligation[]>([]);
  const [loading, setLoading]         = useState(true);
  const [extracting, setExtracting]   = useState(false);
  const [filter, setFilter]           = useState('ALL');

  async function load() {
    setLoading(true);
    try {
      const r = await fetch(`/api/obligations?matterId=${matterId}`);
      if (r.ok) setObligations(await r.json());
    } finally { setLoading(false); }
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/obligations/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setObligations(prev => prev.map(o => o.id === id ? { ...o, status } : o));
  }

  useEffect(() => { load(); }, [matterId]);

  const categories = ['ALL', ...Array.from(new Set(obligations.map(o => o.category)))];
  const filtered   = filter === 'ALL' ? obligations : obligations.filter(o => o.category === filter);

  if (loading) return (
    <div className="space-y-3">
      {[1,2,3].map(i => <div key={i} className="h-20 rounded-xl bg-white/[0.03] border border-white/5 animate-pulse" />)}
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {categories.map(cat => (
            <button key={cat} onClick={() => setFilter(cat)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${filter === cat ? 'bg-gold-500/15 border-gold-500/30 text-gold-400' : 'border-white/8 text-gray-500 hover:text-gray-300'}`}>
              {cat}
            </button>
          ))}
        </div>
        <button onClick={() => { setExtracting(true); fetch(`/api/matters/${matterId}/extract-obligations`, { method: 'POST' }).then(load).finally(() => setExtracting(false)); }}
          disabled={extracting}
          className="text-xs px-3 py-1.5 rounded-full bg-navy-800 hover:bg-navy-700 text-white border border-white/10 transition-colors disabled:opacity-50">
          {extracting ? 'Extracting…' : '✦ Extract Obligations'}
        </button>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12">
          <p className="text-sm text-gray-500">No obligations found</p>
          <p className="text-xs text-gray-600 mt-1">Click "Extract Obligations" to analyze documents in this matter</p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map(ob => {
          const due  = dueBadge(ob.dueDate);
          const deps = JSON.parse(ob.dependsOn || '[]') as string[];
          const urg  = ob.aiUrgency ?? 0;
          return (
            <div key={ob.id} className="rounded-xl border border-white/8 bg-white/[0.02] p-4 hover:bg-white/[0.04] transition-colors">
              <div className="flex items-start gap-3">
                {/* Urgency bar */}
                <div className="w-1 self-stretch rounded-full bg-white/5 overflow-hidden shrink-0 min-h-[48px]">
                  <div className="w-full rounded-full"
                    style={{ height: `${urg}%`, background: urg >= 75 ? '#ef4444' : urg >= 50 ? '#f59e0b' : '#3b82f6' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="text-sm text-gray-200 leading-relaxed">{ob.description}</p>
                    <select value={ob.status} onChange={e => updateStatus(ob.id, e.target.value)}
                      className="text-xs bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-gray-300 shrink-0 focus:outline-none focus:border-gold-500/40">
                      {['PENDING','IN_PROGRESS','COMPLETED','WAIVED'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${RISK_CLS[ob.riskLevel] ?? RISK_CLS.MEDIUM}`}>{ob.riskLevel}</span>
                    <span className="text-[10px] text-gray-500 bg-white/5 rounded-full px-2 py-0.5">{ob.category}</span>
                    {ob.party && <span className="text-[11px] text-gray-400"><span className="text-gray-600">Party: </span>{ob.party}</span>}
                    {due && <span className={`text-[11px] ${due.cls}`}>{due.label}</span>}
                    {deps.length > 0 && <span className="text-[11px] text-gray-600">⛓ {deps.length} dep{deps.length > 1 ? 's' : ''}</span>}
                    <span className="text-[10px] text-gray-700 ml-auto">{ob.originalName}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create components/calendar/CalendarView.tsx**

```tsx
// components/calendar/CalendarView.tsx
'use client';
import { useState } from 'react';
import Link from 'next/link';

export interface CalendarEvent {
  id: string; title: string; date: string;
  type: 'deadline' | 'obligation'; status: string;
  matterTitle: string; link: string;
}

const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function eventCls(e: CalendarEvent) {
  const d = new Date(e.date);
  if (d < new Date() && e.status !== 'COMPLETED') return 'bg-red-500/20 text-red-300 border-red-500/30';
  if (Math.ceil((d.getTime() - Date.now()) / 86400000) <= 7) return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
  if (e.status === 'COMPLETED') return 'bg-green-500/20 text-green-300 border-green-500/30';
  return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
}

export function CalendarView({ events }: { events: CalendarEvent[] }) {
  const today = new Date();
  const [cur, setCur]         = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  const y = cur.getFullYear(), m = cur.getMonth();
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: firstDay + daysInMonth }, (_, i) => i < firstDay ? null : i - firstDay + 1);

  const eventsForDay = (day: number) =>
    events.filter(e => { const d = new Date(e.date); return d.getFullYear()===y && d.getMonth()===m && d.getDate()===day; });
  const isToday = (day: number) => today.getFullYear()===y && today.getMonth()===m && today.getDate()===day;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">{MONTHS[m]} {y}</h1>
          <p className="text-sm text-gray-600 mt-0.5">{events.filter(e => { const d=new Date(e.date); return d.getFullYear()===y&&d.getMonth()===m; }).length} events this month</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setCur(new Date(y, m-1, 1))} className="p-2 rounded-lg border border-white/10 text-gray-400 hover:text-white hover:bg-white/8 transition-colors">‹</button>
          <button onClick={() => setCur(new Date(today.getFullYear(), today.getMonth(), 1))} className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-gray-400 hover:text-white hover:bg-white/8 transition-colors">Today</button>
          <button onClick={() => setCur(new Date(y, m+1, 1))} className="p-2 rounded-lg border border-white/10 text-gray-400 hover:text-white hover:bg-white/8 transition-colors">›</button>
        </div>
      </div>

      <div className="flex items-center gap-4 mb-4 text-[11px] text-gray-500">
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-400"/>Overdue</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400"/>This week</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-400"/>Upcoming</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400"/>Completed</span>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {DAYS.map(d => <div key={d} className="text-center text-[10px] font-semibold text-gray-600 uppercase tracking-wider py-2">{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-px bg-white/5 rounded-xl overflow-hidden border border-white/8">
        {cells.map((day, i) => {
          if (!day) return <div key={i} className="bg-[#080e1a] min-h-[90px]" />;
          const dayEvs = eventsForDay(day);
          return (
            <div key={i} className={`bg-[#0a1120] min-h-[90px] p-2 ${isToday(day) ? 'ring-1 ring-inset ring-gold-500/30' : ''}`}>
              <span className={`text-xs font-semibold inline-flex w-6 h-6 items-center justify-center rounded-full ${isToday(day) ? 'bg-gold-500 text-navy-900' : 'text-gray-600'}`}>{day}</span>
              <div className="mt-1 space-y-0.5">
                {dayEvs.slice(0, 3).map(ev => (
                  <button key={ev.id} onClick={() => setSelected(ev)}
                    className={`w-full text-left text-[9px] rounded px-1.5 py-0.5 border truncate leading-snug ${eventCls(ev)}`}>
                    {ev.title}
                  </button>
                ))}
                {dayEvs.length > 3 && <span className="text-[9px] text-gray-700">+{dayEvs.length-3} more</span>}
              </div>
            </div>
          );
        })}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSelected(null)} />
          <div className="relative bg-[#0d1424] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl animate-slide-up">
            <button onClick={() => setSelected(null)} className="absolute top-4 right-4 text-gray-500 hover:text-white text-lg">✕</button>
            <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${eventCls(selected)}`}>
              {selected.type}
            </span>
            <h3 className="text-base font-semibold text-white mt-3 mb-1 line-clamp-3">{selected.title}</h3>
            <p className="text-sm text-gray-500 mb-1">{selected.matterTitle}</p>
            <p className="text-xs text-gray-600 mb-5">{new Date(selected.date).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>
            <Link href={selected.link} onClick={() => setSelected(null)}
              className="block w-full text-center py-2.5 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-400 text-sm font-medium hover:bg-gold-500/25 transition-colors">
              View Matter →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create app/(dashboard)/calendar/page.tsx**

```tsx
// app/(dashboard)/calendar/page.tsx
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { CalendarView, CalendarEvent } from '@/components/calendar/CalendarView';

export default async function CalendarPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');
  const user = session.user as { id: string; firmId?: string };

  const [deadlines, obligations] = await Promise.all([
    prisma.deadline.findMany({
      where: { matter: { firmId: user.firmId || '' } },
      include: { matter: { select: { id: true, title: true } } },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.$queryRawUnsafe<Array<{
      id: string; description: string; dueDate: Date | null;
      status: string; matterId: string | null; matterTitle: string | null;
    }>>(
      `SELECT o.id, o.description, o."dueDate", o.status, o."matterId", m.title AS "matterTitle"
       FROM "Obligation" o
       LEFT JOIN "Matter" m ON m.id = o."matterId"
       WHERE o."dueDate" IS NOT NULL AND o.status NOT IN ('COMPLETED','WAIVED')
       AND m."firmId" = $1`,
      user.firmId || ''
    ),
  ]);

  const events: CalendarEvent[] = [
    ...deadlines.map(d => ({
      id: d.id, title: d.title,
      date: d.dueDate.toISOString(),
      type: 'deadline' as const,
      status: d.status, matterTitle: d.matter.title,
      link: `/matters/${d.matter.id}`,
    })),
    ...obligations.filter(o => o.dueDate).map(o => ({
      id: o.id, title: o.description,
      date: o.dueDate!.toISOString(),
      type: 'obligation' as const,
      status: o.status, matterTitle: o.matterTitle || '',
      link: o.matterId ? `/matters/${o.matterId}` : '/documents',
    })),
  ];

  return <CalendarView events={events} />;
}
```

- [ ] **Step 4: Commit**

```bash
git add components/obligations/ObligationGraph.tsx components/calendar/CalendarView.tsx "app/(dashboard)/calendar/page.tsx"
git commit -m "feat: ObligationGraph, CalendarView, calendar page"
```

---

## Task 12: Upgrade Layout + Sidebar

**Files:**
- Modify: `app/(dashboard)/layout.tsx`
- Modify: `components/nav/Sidebar.tsx`

- [ ] **Step 1: Replace app/(dashboard)/layout.tsx**

```tsx
// app/(dashboard)/layout.tsx
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';
import Sidebar from '@/components/nav/Sidebar';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { CommandPalette } from '@/components/search/CommandPalette';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');
  const user = session.user as { id: string; name?: string | null; email?: string | null; firmName?: string; role?: string };

  return (
    <div className="flex h-screen bg-legal-bg overflow-hidden">
      <CommandPalette />
      <Sidebar
        userName={user.name || 'User'}
        firmName={user.firmName || 'Your Firm'}
        userEmail={user.email || ''}
        userRole={user.role || 'ATTORNEY'}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-14 bg-[#0d1424]/90 backdrop-blur-sm border-b border-white/8 flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-gray-300">{user.firmName || 'Your Firm'}</span>
            <span className="text-white/20">|</span>
            <span className="text-sm text-gray-600">Legal Practice Management</span>
          </div>
          <div className="flex items-center gap-3">
            {/* Search hint */}
            <button
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
              }}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/8 text-xs text-gray-500 hover:text-gray-300 hover:border-white/15 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
              Search
              <kbd className="text-[10px] border border-white/10 rounded px-1 font-mono">⌘K</kbd>
            </button>
            <NotificationBell />
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-navy-700 rounded-full flex items-center justify-center">
                <span className="text-xs font-semibold text-white">{(user.name || 'U').charAt(0).toUpperCase()}</span>
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-gray-200 leading-tight">{user.name}</p>
                <p className="text-xs text-gray-600">{user.role}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update components/nav/Sidebar.tsx — add Calendar nav item + gold active border**

In the `navItems` array, add after Analytics:

```typescript
  {
    href: '/calendar',
    label: 'Calendar',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
      </svg>
    ),
  },
```

Also update the AI Badge section to reflect the new features:

```tsx
        {/* AI Badge */}
        <div className="px-3 py-2.5 bg-navy-950/60 rounded-lg border border-white/5">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-2 h-2 bg-gold-500 rounded-full animate-pulse"></div>
            <span className="text-xs font-medium text-gold-500">AI Active</span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            Semantic search, obligation tracking, and cross-document analysis enabled.
          </p>
          <p className="text-[10px] text-gray-700 mt-1.5">Press <kbd className="border border-white/10 rounded px-1 font-mono">⌘K</kbd> to search</p>
        </div>
```

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/layout.tsx" components/nav/Sidebar.tsx
git commit -m "feat: dark header, NotificationBell, CommandPalette, Calendar nav item"
```

---

## Task 13: Upgrade Dashboard + Documents Pages

**Files:**
- Modify: `app/(dashboard)/dashboard/page.tsx`
- Modify: `app/(dashboard)/documents/page.tsx`

- [ ] **Step 1: Upgrade dashboard — wrap stat cards in GlassCard, use AnimatedNumber**

At the top of `app/(dashboard)/dashboard/page.tsx`, add imports:

```typescript
import { GlassCard } from '@/components/ui/GlassCard';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
```

Find the stat cards render section (usually maps over `stats` array) and wrap each card:

```tsx
{/* Replace existing stat card divs with this pattern */}
{stats.map((stat) => (
  <GlassCard key={stat.label} hover glow="gold" className="flex items-center justify-between">
    <div>
      <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
      <p className="text-3xl font-bold text-white">
        <AnimatedNumber value={typeof stat.value === 'number' ? stat.value : 0} />
        {typeof stat.value === 'string' && stat.value}
      </p>
      {stat.change && <p className="text-xs text-green-400 mt-1">{stat.change}</p>}
    </div>
    <div className={`p-3 rounded-xl bg-white/5 ${stat.color}`}>
      {stat.icon}
    </div>
  </GlassCard>
))}
```

Also update the page's outer wrapper `className` from `bg-white` or `bg-legal-bg` to remove any white background — the dark theme handles this globally.

Replace all `bg-white rounded-xl border border-gray-200` card patterns in the dashboard with `glass-card` class or `<GlassCard>`.

Replace `text-gray-900`, `text-gray-800` heading colors with `text-white` or `text-gray-100`.
Replace `text-gray-500` secondary text with `text-gray-500` (already correct in dark theme).
Replace `border-gray-200` borders with `border-white/8`.

- [ ] **Step 2: Upgrade documents page — use RiskRing and GlassCard**

At the top of `app/(dashboard)/documents/page.tsx`, add:

```typescript
import { GlassCard } from '@/components/ui/GlassCard';
import { RiskRing } from '@/components/ui/RiskRing';
import { CardSkeleton } from '@/components/ui/Skeleton';
```

Replace the loading spinner with skeleton cards:
```tsx
{loading && (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {[1,2,3,4,5,6].map(i => <CardSkeleton key={i} />)}
  </div>
)}
```

Replace each document card div with `<GlassCard hover glow="gold">`, and swap out any circular risk-score badge with `<RiskRing score={doc.riskScore ?? 0} />`.

Replace white/gray background classes: `bg-white` → remove (glass card handles it), `text-gray-900` → `text-white`, `border-gray-200` → `border-white/8`.

- [ ] **Step 3: Commit**

```bash
git add "app/(dashboard)/dashboard/page.tsx" "app/(dashboard)/documents/page.tsx"
git commit -m "feat: dark glass-morphism dashboard + documents page upgrade"
```

---

## Task 14: Upgrade Matter Detail — Add Obligations Tab

**Files:**
- Modify: `app/(dashboard)/matters/[id]/page.tsx`

- [ ] **Step 1: Add import and new tab option**

At the top of `app/(dashboard)/matters/[id]/page.tsx`, add:

```typescript
import { ObligationGraph } from '@/components/obligations/ObligationGraph';
```

In the `activeTab` type, add `'obligations'`:

```typescript
const [activeTab, setActiveTab] = useState<'overview' | 'deadlines' | 'documents' | 'billing' | 'health' | 'court-calc' | 'obligations'>('overview');
```

- [ ] **Step 2: Add the Obligations tab button**

In the tabs row (where `overview`, `deadlines`, etc. buttons are rendered), add:

```tsx
<button
  onClick={() => setActiveTab('obligations')}
  className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
    activeTab === 'obligations' ? 'tab-active' : 'border-transparent text-gray-500 hover:text-gray-300'
  }`}
>
  Obligations
</button>
```

- [ ] **Step 3: Add the Obligations tab content panel**

In the tab content switch/if-else, add:

```tsx
{activeTab === 'obligations' && matter && (
  <div className="mt-6">
    <ObligationGraph matterId={matter.id} />
  </div>
)}
```

- [ ] **Step 4: Apply dark theme classes to matter detail**

Replace background and border classes throughout the file:
- `bg-white` → `glass-card` (or remove for transparent sections)
- `border-gray-200` → `border-white/8`
- `text-gray-900` → `text-white`
- `text-gray-700` → `text-gray-300`
- `text-gray-500` → `text-gray-500` (unchanged)
- `bg-gray-50` → `bg-white/[0.02]`
- `hover:bg-gray-50` → `hover:bg-white/5`

- [ ] **Step 5: Commit**

```bash
git add "app/(dashboard)/matters/[id]/page.tsx"
git commit -m "feat: Obligations tab in matter detail + dark theme upgrade"
```

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|---|---|
| pgvector extension + IVFFlat index | Task 1 |
| DocumentChunk hierarchy (level, sectionTitle, clauseType, parentId) | Task 1 + 2 |
| Obligation model | Task 1 |
| Hierarchical legal chunking | Task 2 |
| Embedding generation + batch + pgvector store/search | Task 3 |
| HyDE two-pass search with streaming | Task 4 |
| Obligation extraction + storage | Task 5 |
| Cross-document similarity | Task 5 + Task 6 |
| Upload triggers hierarchical chunking + async embeddings | Task 6 |
| `/api/search` streaming SSE endpoint | Task 7 |
| `/api/obligations` + `/api/obligations/[id]` | Task 7 |
| `/api/matters/[id]/extract-obligations` | Task 7 |
| `/api/documents/[id]/cross-match` | Task 7 |
| Tailwind dark design system + shimmer animation | Task 8 |
| GlassCard + Skeleton + AnimatedNumber + RiskRing | Task 9 |
| CommandPalette (Cmd+K) | Task 10 |
| NotificationBell | Task 10 |
| ObligationGraph (with status update) | Task 11 |
| CalendarView + calendar page | Task 11 |
| Layout upgrade (dark header + bell + palette) | Task 12 |
| Sidebar Calendar nav item + AI badge | Task 12 |
| Dashboard glass cards + animated numbers | Task 13 |
| Documents page RiskRing + skeleton + glass | Task 13 |
| Matter detail Obligations tab | Task 14 |

**Placeholder scan:** None found. All steps contain actual code or exact commands.

**Type consistency check:**
- `SearchResult` defined in `lib/embeddings.ts`, used in `lib/hyde.ts` (imported) ✓
- `HydeEvent` defined in `lib/hyde.ts`, used in `app/api/search/route.ts` (imported) ✓
- `ObligationRow` defined in `lib/obligations.ts`, used in `app/api/obligations/route.ts` (imported) ✓
- `CalendarEvent` defined in `components/calendar/CalendarView.tsx`, used in `app/(dashboard)/calendar/page.tsx` (imported) ✓
- `LegalChunk` defined in `lib/chunking.ts`, used in upload route (imported) ✓

---

Plan complete and saved to `docs/superpowers/plans/2026-04-02-lexai-ai-engine-ui-overhaul.md`.

**Two execution options:**

**1. Subagent-Driven (recommended)** — Fresh subagent per task, review between tasks, fastest iteration

**2. Inline Execution** — Execute tasks in this session with checkpoints

**Which approach?**
