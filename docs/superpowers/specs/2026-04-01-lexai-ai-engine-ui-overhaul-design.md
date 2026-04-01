# LexAI — Advanced AI Engine & UI Overhaul Design Spec

**Date:** 2026-04-01
**Status:** Approved
**Scope:** Two parallel tracks — Advanced Legal AI Engine (Track 1) + Bold & Professional UI Overhaul (Track 2)

---

## 1. Goals

- Implement a production-grade semantic search engine powered by Hierarchical RAG + HyDE
- Add cross-document intelligence and obligation dependency graph tracking
- Overhaul the UI to be bold, professional, and aesthetically premium (glass-morphism, animations, rich visuals)
- All features must be production-ready: error handling, streaming, fallbacks, type-safe

---

## 2. Track 1 — Advanced Legal AI Engine

### 2.1 Database Schema Changes

**Extend `DocumentChunk`:**
```prisma
model DocumentChunk {
  id           String                      @id @default(cuid())
  documentId   String
  content      String
  chunkIndex   Int
  level        String                      @default("clause") // "section" | "clause" | "sentence"
  sectionTitle String?
  clauseType   String?
  parentId     String?
  embedding    Unsupported("vector(1536)")?
  document     Document                    @relation(fields: [documentId], references: [id], onDelete: Cascade)
  parent       DocumentChunk?              @relation("ChunkHierarchy", fields: [parentId], references: [id])
  children     DocumentChunk[]             @relation("ChunkHierarchy")
}
```

**New `Obligation` model:**
```prisma
model Obligation {
  id          String    @id @default(cuid())
  documentId  String
  matterId    String?
  description String
  party       String?
  dueDate     DateTime?
  riskLevel   String    @default("MEDIUM") // LOW | MEDIUM | HIGH | CRITICAL
  category    String?   // Payment | Delivery | Notice | Performance | Confidentiality | Termination
  status      String    @default("PENDING") // PENDING | IN_PROGRESS | COMPLETED | OVERDUE | WAIVED
  dependsOn   String[]  // IDs of obligations this one depends on
  aiUrgency   Int?      // 0–100 urgency score
  notes       String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  document    Document  @relation(fields: [documentId], references: [id], onDelete: Cascade)
  matter      Matter?   @relation(fields: [matterId], references: [id])
}
```

**Supabase migration required:**
```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE INDEX ON "DocumentChunk" USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
```

### 2.2 Hierarchical Legal Chunking (`lib/chunking.ts`)

**Strategy:**
1. Parse document text into logical sections using heading detection (ALL CAPS lines, numbered sections like "1.", "Article I", "SECTION 2")
2. Within each section, split into clauses at sentence-boundary-aware points (respect parentheses, semicolons, sub-clause markers)
3. Each clause is further split into sentences for fine-grained retrieval
4. Build parent-child links: Section → Clause → Sentence
5. Each node stores: `level`, `sectionTitle`, `clauseType` (auto-detected: indemnification, payment, termination, etc.), `parentId`, `chunkIndex`

**Clause type auto-detection:** keyword matching against a legal taxonomy:
- indemnification, limitation of liability, payment, termination, confidentiality, non-compete, governing law, dispute resolution, warranty, force majeure, assignment, notice

**Output:** Flat array of `DocumentChunk` objects with hierarchy encoded via `parentId`.

### 2.3 Embedding Generation (`lib/embeddings.ts`)

**Provider:** OpenAI-compatible `text-embedding-3-small` via Together.ai (`AI_BASE_URL` + `AI_API_KEY`)
**Dimensions:** 1536
**Batch size:** 20 chunks per API call (rate limit safe)
**Model:** `text-embedding-3-small` (or Together.ai equivalent)

**Functions:**
- `generateEmbedding(text: string): Promise<number[]>` — single embedding
- `generateEmbeddingsBatch(texts: string[]): Promise<number[][]>` — batched
- `storeChunkEmbeddings(chunks: DocumentChunk[]): Promise<void>` — upsert to DB via raw Prisma SQL
- `similaritySearch(queryEmbedding: number[], firmId: string, limit?: number): Promise<SearchResult[]>` — pgvector cosine search

**pgvector query:**
```sql
SELECT dc.id, dc.content, dc."sectionTitle", dc."clauseType", dc.level, dc."parentId",
       d.id as "documentId", d.filename, d."matterId",
       1 - (dc.embedding <=> $1::vector) as similarity
FROM "DocumentChunk" dc
JOIN "Document" d ON d.id = dc."documentId"
WHERE d."firmId" = $2
ORDER BY dc.embedding <=> $1::vector
LIMIT $3;
```

### 2.4 HyDE Search Pipeline (`lib/hyde.ts`)

**Query flow:**
1. Receive raw user query (e.g., "find uncapped indemnification clauses")
2. Claude generates a *hypothetical ideal legal clause* that would answer the query (50-100 words, legal prose)
3. Embed the hypothetical clause (not the original query)
4. Run pgvector similarity search against all `DocumentChunk` embeddings for the firm
5. Retrieve top-20 chunks, walk up hierarchy to fetch parent context
6. Claude synthesizes a final answer with: direct answer, source citations (document name + section), risk notes
7. Stream the synthesis response back to the client

**Hypothetical generation prompt:**
```
You are a legal document expert. Given the following search query from an attorney,
write a hypothetical legal clause (50-100 words) that would be a perfect match for this query.
Write it as if it were an actual clause from a contract. Be specific and use precise legal language.

Query: {query}
Hypothetical clause:
```

**Streaming:** Use `anthropic.messages.stream()` for the synthesis step. Return a `ReadableStream` to the client.

### 2.5 Cross-Document Intelligence (`lib/cross-document.ts`)

**Trigger:** After embeddings are stored for a new document upload.

**Process:**
1. For each clause-level chunk in the new document, run similarity search across all other firm documents
2. Filter results with similarity > 0.85
3. For each match, check if the matched clause has a `riskLevel` (from `ClauseExtraction`)
4. Also compare against `Clause` library entries
5. Generate a `CrossDocumentMatch` result: `{ newChunkId, matchedChunkId, matchedDocumentId, similarity, riskNote }`
6. Store matches and surface as notifications

**API:** `POST /api/documents/[id]/cross-match` — runs after upload, returns matches

### 2.6 Obligation Dependency Graph (`lib/obligations.ts`)

**Extraction prompt to Claude:**
```
Analyze this legal document and extract all obligations. For each obligation return:
- description: exact obligation in plain English
- party: who must perform it (use exact party names from the document)
- dueDate: ISO date if mentioned, null if not
- category: one of [Payment, Delivery, Notice, Performance, Confidentiality, Termination, Other]
- riskLevel: LOW | MEDIUM | HIGH | CRITICAL
- dependsOn: descriptions of other obligations this one requires first (to build the graph)
- aiUrgency: 0-100 urgency score

Return as JSON array.
```

**Dependency resolution:** After extraction, match `dependsOn` descriptions to other extracted obligations by fuzzy text match, build the `dependsOn` ID array.

**Storage:** All obligations stored in `Obligation` table with `documentId`, `matterId` (if document belongs to a matter), full dependency graph.

**API routes:**
- `POST /api/documents/[id]/extract-obligations` — extract + store (upgraded from current stub)
- `GET /api/obligations?matterId=` — fetch obligations for a matter
- `PATCH /api/obligations/[id]` — update status

### 2.7 Search API (`/api/search`)

**Request:** `POST /api/search` `{ query: string, firmId: string, stream?: boolean }`

**Response (streaming):** Server-sent events with:
- `{ type: 'hypothesis', content: string }` — the generated hypothetical clause
- `{ type: 'chunks', results: SearchResult[] }` — raw retrieval results
- `{ type: 'answer', content: string }` — streaming synthesis
- `{ type: 'done' }` — end of stream

**Response (non-streaming):** `{ answer: string, sources: Source[], hypothesis: string }`

---

## 3. Track 2 — UI Overhaul (Bold & Professional)

### 3.1 Design Language

**Glass-morphism cards:**
```css
background: rgba(255, 255, 255, 0.05);
backdrop-filter: blur(12px);
border: 1px solid rgba(255, 255, 255, 0.1);
box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.1);
```

**Color palette (enhanced):**
- Base: `#0a0f1e` (deep space navy)
- Surface: `#111827` (card backgrounds)
- Primary: `#1e3a5f` (navy-800)
- Accent: `#d4af37` (legal gold)
- Accent glow: `rgba(212, 175, 55, 0.15)`
- Success: `#10b981`, Warning: `#f59e0b`, Danger: `#ef4444`
- Text primary: `#f9fafb`, Text secondary: `#9ca3af`

**Typography:** Inter for UI, Georgia for legal document content areas

**Animations:**
- Page transitions: `translateY(8px) → translateY(0)` + `opacity 0 → 1`, 200ms ease-out
- Card hover: `translateY(-2px)` + box-shadow intensify, 150ms
- Skeleton loaders: shimmer animation replacing all spinners
- Number counters: animate from 0 to value on dashboard load

### 3.2 Global Search — Command Palette (`components/search/CommandPalette.tsx`)

- Triggered by `Cmd+K` / `Ctrl+K`
- Full-screen overlay with blur backdrop
- Input box at top, results below in categorized sections
- Real-time HyDE search with 300ms debounce
- Result categories: Documents, Matters, Clients, Research
- Each result shows: icon, title, subtitle (matter name / date), similarity badge
- Keyboard navigation: arrow keys, Enter to navigate, Esc to close
- Streaming indicator while AI synthesizes answer
- Renders the AI answer inline before showing document links

### 3.3 Notification Bell (`components/notifications/NotificationBell.tsx`)

- Fixed in top-right of all dashboard pages
- Badge showing unread count
- Dropdown panel (360px wide) with notification feed
- Notification types: deadline approaching, obligation overdue, high-risk document uploaded, cross-document match found
- Each notification: icon, title, body, time ago, "View" link
- Mark as read on click, "Mark all read" button
- Stored in localStorage (no DB needed for MVP)
- Auto-generated from: deadlines within 7 days, obligations overdue, new cross-document matches

### 3.4 Calendar View (`/dashboard/calendar/page.tsx`)

- Monthly grid layout
- Events from: Matter deadlines, Obligation due dates
- Color-coded: red (overdue), amber (this week), blue (upcoming), green (completed)
- Click event → slide-in detail panel (matter name, obligation/deadline description, quick status update)
- Navigation: prev/next month, "Today" button
- No external calendar library — pure CSS grid, built from scratch

### 3.5 Obligation Graph UI (`components/obligations/ObligationGraph.tsx`)

- Renders in matter detail page as a new "Obligations" tab
- List view (default): grouped by category, sortable by urgency/dueDate/riskLevel
- Dependency indicators: if obligation has `dependsOn`, show a chain icon with tooltip listing dependencies
- Status toggle inline: PENDING → IN_PROGRESS → COMPLETED
- Risk level badges with color coding
- "Extract Obligations" button triggers the AI extraction + stores results
- Critical path highlighted: obligations with no dependencies and the highest urgency shown first

### 3.6 Component Upgrades

**Upgraded components:**
- `Card` → glass-morphism variant with hover glow
- All stat cards on `/dashboard` → animated number counters + sparkline charts
- `RiskScore` component → circular progress ring with color gradient
- Document list → rich cards with risk badge, party count, clause count
- Matter list → health score bar, deadline countdown chip
- Sidebar → active item gets gold left border + subtle glow, hover states polished
- All buttons → subtle shimmer on hover, proper focus rings
- All modals → glass overlay, slide-up animation

### 3.7 Skeleton Loaders

Replace all loading spinners with content-shaped skeletons:
- Dashboard: skeleton for each KPI card, table rows
- Document list: skeleton cards matching document card shape
- Search results: skeleton result rows while streaming
- Skeleton animation: CSS shimmer (`background-position` animation)

---

## 4. Updated API Surface

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/search` | HyDE semantic search (streaming) |
| POST | `/api/documents/[id]/extract-obligations` | Extract + store obligation graph |
| GET | `/api/obligations` | List obligations (filterable by matterId) |
| PATCH | `/api/obligations/[id]` | Update obligation status |
| POST | `/api/documents/[id]/cross-match` | Cross-document similarity check |
| GET | `/api/notifications` | Fetch generated notifications |

---

## 5. File Structure — New Files

```
lib/
  chunking.ts          # Hierarchical legal document chunking
  embeddings.ts        # Embedding generation + pgvector search
  hyde.ts              # HyDE query pipeline + streaming synthesis
  cross-document.ts    # Cross-document similarity matching
  obligations.ts       # Obligation extraction + dependency graph

app/api/
  search/route.ts                          # HyDE search endpoint
  obligations/route.ts                     # List obligations
  obligations/[id]/route.ts                # Update obligation
  documents/[id]/cross-match/route.ts      # Cross-document check
  dashboard/calendar/page.tsx              # Calendar view page

components/
  search/
    CommandPalette.tsx     # Cmd+K search overlay
    SearchResult.tsx       # Individual result card
  notifications/
    NotificationBell.tsx   # Bell + dropdown
    NotificationItem.tsx   # Single notification
  obligations/
    ObligationGraph.tsx    # Dependency graph view
    ObligationCard.tsx     # Single obligation card
  ui/
    Skeleton.tsx           # Skeleton loader components
    GlassCard.tsx          # Glass-morphism card wrapper
    AnimatedNumber.tsx     # Counting animation
    RiskRing.tsx           # Circular risk score ring
```

---

## 6. Migration Plan

1. Add pgvector SQL migration (run once on Supabase)
2. Update `DocumentChunk` schema + add `Obligation` model
3. Run `prisma db push` (non-breaking additions)
4. Implement `lib/` modules (chunking, embeddings, hyde, obligations)
5. Update document upload route to use hierarchical chunking + embeddings
6. Add new API routes
7. Implement UI components (GlassCard, Skeleton, CommandPalette, NotificationBell)
8. Upgrade existing pages with new design language
9. Add Calendar page + Obligation tab in matter detail

---

## 7. Production Considerations

- **Embedding generation is async:** Document upload returns immediately; embeddings generated in background (or inline with progress streaming)
- **pgvector index:** IVFFlat index with 100 lists for fast ANN search at scale
- **Rate limiting:** Batch embedding calls (20 per request), add retry with exponential backoff
- **Fallback:** If embedding API fails, document still uploads; search falls back to Prisma full-text (`contains`)
- **Streaming:** All Claude calls use streaming; client handles SSE gracefully with error recovery
- **Type safety:** All new modules are fully typed; no `any` types
- **Error boundaries:** Each new UI section wrapped in React error boundary
