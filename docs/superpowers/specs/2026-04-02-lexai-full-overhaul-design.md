# LexAI Full Overhaul Design Spec
**Date:** 2026-04-02  
**Goal:** Exceed Harvey AI across every dimension — better AI, better UX, better performance, lower cost.

---

## 1. Guiding Principles

- **Single model, maximum efficiency.** Llama 4 Maverick via Together.xyz. No multi-model routing — no extra cost, no latency variance.
- **Stream everything.** Every AI response streams via Vercel AI SDK `streamText`. No spinners waiting for full responses.
- **RAG-first.** Every AI call is augmented by the firm's Knowledge Base before hitting the model. Generic answers are unacceptable.
- **No blocking UI.** All heavy operations (document ingestion, DD analysis, batch processing) run as background jobs. UI shows live progress.
- **Performance.** Server components everywhere possible. Client components only where interactivity is required. Aggressive caching with Next.js `unstable_cache`.

---

## 2. AI Core

### 2.1 Model
- Provider: Together.xyz
- Model: `meta-llama/Llama-4-Maverick-17B-128E-Instruct`
- All calls use the Vercel AI SDK (`ai` package) with `streamText` for streaming, `generateText` for background jobs
- System prompt is dynamically assembled per request: base persona + firm voice profile + retrieved RAG context

### 2.2 RAG Pipeline

**Ingestion (background, non-blocking):**
1. Document uploaded → queued as background job
2. Layout-aware parsing: PDF (pdf-parse + layout heuristics), DOCX (mammoth)
3. Semantic chunking: split on legal clause/section boundaries, not fixed character counts. Target chunk size: 400–600 tokens with 50-token overlap.
4. Three-level indexing per document:
   - L1: Full-document summary (1 embedding)
   - L2: Section summaries (1 embedding each)
   - L3: Clause-level chunks (1 embedding each)
5. Metadata extracted per chunk: `documentType`, `parties`, `dates`, `jurisdiction`, `practiceArea`, `matterId`, `tags`
6. Each chunk stored in `KnowledgeChunk` table (Supabase pgvector, 1536-dim)
7. BM25 keyword index maintained in parallel (PostgreSQL full-text search `tsvector`)

**Retrieval (per AI call):**
1. Query preprocessing: extract key legal terms, expand abbreviations
2. HyDE: generate a short hypothetical answer, embed it alongside the original query
3. Dense retrieval: pgvector cosine similarity top-20 (using both original + HyDE embeddings)
4. Sparse retrieval: PostgreSQL full-text search top-20
5. Reciprocal Rank Fusion: merge dense + sparse results into unified ranked list
6. Cross-encoder re-ranking: score top-20 → keep top-5 most relevant chunks
7. Metadata filtering: restrict to relevant matter/practice area/document type when context is known
8. Contextual compression: extract only the 2–3 most relevant sentences per chunk
9. Output: 5 compressed chunks with source metadata → injected into system prompt

**Caching:**
- Redis (Upstash) caches query embeddings + retrieval results for 1 hour
- Identical/near-identical queries served from cache instantly

**Embeddings:** OpenAI `text-embedding-3-small` (cheapest, sufficient quality, 1536 dims)

---

## 3. Feature Modules

### 3.1 AI Assistant (Global Chat)
**Route:** Persistent panel, accessible from all pages via `Cmd+K` or sidebar button  
**Architecture:**
- `AiAssistantPanel` client component, rendered in dashboard layout
- Collapsible right-side drawer (320px wide, full-height)
- Conversation stored in `AiConversation` + `AiMessage` tables per user
- Each message includes: role, content, tool calls used, source citations, matterId/documentId context
- Context awareness: reads current URL → injects active matter/document into system prompt automatically
- Tool routing: assistant detects intent → routes to correct tool:
  - Research intent → calls `/api/research` logic inline
  - Draft intent → opens drafts page with pre-filled context
  - Analysis intent → runs document analysis inline
  - @mentions: `@matter [name]` pulls matter context, `@doc [name]` pulls document summary

**UI:**
- Streaming token-by-token display
- Citation bubbles on hover show source document + page
- Copy/export any response
- Suggested follow-ups generated after each response
- Command palette: `/research`, `/draft`, `/analyze`, `/summarize`

### 3.2 Knowledge Base
**Route:** `/knowledge-base`  
**Architecture:**
- Upload: drag-drop multi-file, batch up to 50 docs
- Background ingestion queue: each doc shows status (Queued → Parsing → Chunking → Embedding → Indexed)
- Real-time status updates via Supabase Realtime subscriptions
- Tags: practice area, document type, custom tags
- Search: hybrid search over firm's own KB (same RAG retrieval pipeline)
- Stats: total docs indexed, chunks, avg retrieval latency, most-used docs
- Playbooks: special KB category — firm's standard positions (e.g. "our NDA template always requires mutual confidentiality"). Used in contract redlining.

**Efficiency:** Incremental re-indexing — only changed/new sections re-embedded, not whole document.

### 3.3 Due Diligence
**Route:** `/due-diligence`  
**Architecture:**
- Create DD project: name, deal type (M&A, real estate, financing), target company
- Bulk upload: up to 500 documents per project, organized into folders/categories
- AI analysis runs as background job with progress bar
- Per-document analysis: risk score, key clauses, defined terms, anomalies
- Cross-document analysis: 
  - Defined terms consistency (same term defined differently in 2 docs = flagged)
  - Conflicting obligations detected
  - Missing standard clauses by document type
  - Change of control provisions aggregated
- DD Report generated: executive summary + risk matrix by category (IP, Employment, Regulatory, Financial, Litigation, Environmental)
- Export: PDF report + Excel risk matrix
- Matter integration: link DD project to a matter

### 3.4 Litigation Support
**Route:** `/litigation`  
**Architecture:**
- Case builder: input matter facts, claim types, jurisdiction
- AI generates:
  - Case theory (strongest narrative for client's position)
  - Element-by-element analysis (each element, evidence supporting it, gaps)
  - Counter-argument map (opposing counsel's likely arguments + rebuttals)
  - Relevant precedents (from KB + research)
  - Recommended motions to file
- Deposition prep:
  - Upload transcript (PDF/TXT)
  - AI extracts: key admissions, inconsistencies with prior statements, useful testimony
  - Generate question outline for follow-up deposition
- Timeline builder: visual timeline of case events, auto-extracted from documents
- All outputs streamable, saveable to matter

### 3.5 Contract Redlining
**Route:** Document detail page → "Redline" tab  
**Architecture:**
- AI compares uploaded contract against:
  1. Firm's standard playbook (retrieved from Knowledge Base)
  2. User-specified requirements (checkboxes: "We represent buyer/seller/lender")
- Generates tracked-change suggestions:
  - Each suggestion: original text → proposed text + reason + risk level
  - Color coded: green (add), red (delete), yellow (modify)
  - Accept/reject per suggestion or bulk accept all low-risk
- Negotiation mode: input opposing party's latest redlines → AI recommends which to accept/push back on + alternative language
- Export: DOCX with proper tracked changes markup

### 3.6 Workflow Automation
**Route:** `/workflows`  
**Architecture:**
- Workflow definition: trigger → conditions → action chain
- Triggers: document uploaded, deadline created, matter status changed, intake form submitted, time entry logged, manual
- Conditions: document type equals X, risk score above Y, matter type equals Z, assignee equals
- Actions: create task, send in-app notification, assign matter, generate draft document, run document analysis, send to client portal, create deadline, require approval (blocks until approved)
- Pre-built templates: 
  - "New NDA uploaded → analyze → flag if risk > 60 → assign to senior attorney"
  - "Deadline within 3 days → notify assigned attorney + create urgent task"
  - "Intake form submitted → create matter → assign attorney → send welcome doc to client"
- Visual builder: drag-drop trigger/condition/action blocks
- Run history: every workflow execution logged with status, duration, steps completed

### 3.7 Client Portal
**Route:** `/portal` (internal) + `/client/[token]` (external, no auth required)  
**Architecture:**
- Attorney creates a portal for a matter: select documents to share, set permissions (view-only / can upload / can comment)
- Generates a secure signed URL token (expires configurable: 7/30/90 days or never)
- Client view: clean, branded interface (firm name/logo) — no LexAI branding visible
- Features for client: view docs, download, upload requested docs, leave comments on specific pages
- Attorney sees: when client viewed each doc, what they downloaded, comments to respond to
- Real-time notifications: attorney notified when client uploads or comments
- No client login — token is the auth. Token can be revoked instantly.

### 3.8 Security & Audit Logs
**Route:** `/settings/audit`, `/settings/team`  
**Roles:** ADMIN, ATTORNEY, PARALEGAL, VIEWER  
**Permissions matrix:**
- ADMIN: all permissions
- ATTORNEY: own matters + firm-wide documents + billing + research
- PARALEGAL: assigned matters only, no billing, no analytics
- VIEWER: read-only on shared matters

**Audit Log:**
- Every action logged: user, action type, resource type, resource ID, IP address, timestamp
- Actions tracked: login, document view/download/upload/delete, AI query, draft generated, matter created/modified, time entry, portal share created
- `/settings/audit` page: filterable by user, action, date range
- Export as CSV
- Retention: 2 years

### 3.9 UI Overhaul
**Landing Page:**
- Complete redesign: full-screen hero with animated dashboard preview
- Social proof section, feature comparison table vs competitors
- Pricing section
- Testimonials

**Dashboard:**
- Live activity feed (real-time, Supabase Realtime): shows last 10 actions across the firm
- Matter health scores (AI-computed: deadline proximity + doc completeness + billing status)
- Billing velocity chart (hours billed per day, current month)
- Quick-create floating action button

**Global:**
- Command palette: `Cmd+K` — search matters, docs, run AI actions, navigate pages
- Dark mode (persisted per user in DB)
- Collapsible sidebar (icon-only mode)
- Global search: searches across matters, documents, research history, drafts simultaneously
- Toast notifications for async job completions
- Keyboard shortcuts throughout

**Performance:**
- All data-fetching pages are React Server Components
- Streaming server-side rendering for heavy pages
- Optimistic UI updates on mutations
- Image optimization, font preloading

---

## 4. Database Schema Additions

```prisma
model KnowledgeDocument {
  id           String   @id @default(cuid())
  firmId       String
  title        String
  fileUrl      String
  fileType     String
  practiceArea String?
  docType      String?
  tags         String[]
  status       String   @default("QUEUED") // QUEUED, PROCESSING, INDEXED, FAILED
  chunkCount   Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  chunks       KnowledgeChunk[]
  firm         Firm     @relation(fields: [firmId], references: [id])
}

model KnowledgeChunk {
  id           String   @id @default(cuid())
  documentId   String
  content      String
  level        String   // L1_SUMMARY, L2_SECTION, L3_CLAUSE
  embedding    Unsupported("vector(1536)")?
  metadata     Json
  tsv          Unsupported("tsvector")?
  document     KnowledgeDocument @relation(fields: [documentId], references: [id])
}

model AiConversation {
  id        String   @id @default(cuid())
  userId    String
  matterId  String?
  title     String?
  createdAt DateTime @default(now())
  messages  AiMessage[]
  user      User     @relation(fields: [userId], references: [id])
}

model AiMessage {
  id             String   @id @default(cuid())
  conversationId String
  role           String   // user, assistant
  content        String   @db.Text
  citations      Json?
  toolsUsed      Json?
  createdAt      DateTime @default(now())
  conversation   AiConversation @relation(fields: [conversationId], references: [id])
}

model DueDiligenceProject {
  id          String   @id @default(cuid())
  firmId      String
  matterId    String?
  name        String
  dealType    String
  status      String   @default("ACTIVE")
  reportUrl   String?
  createdAt   DateTime @default(now())
  documents   DueDiligenceDocument[]
}

model DueDiligenceDocument {
  id          String   @id @default(cuid())
  projectId   String
  documentId  String
  category    String?
  analysis    Json?
  riskScore   Int?
  project     DueDiligenceProject @relation(fields: [projectId], references: [id])
}

model WorkflowTemplate {
  id          String   @id @default(cuid())
  firmId      String
  name        String
  description String?
  trigger     Json
  conditions  Json
  actions     Json
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  instances   WorkflowInstance[]
}

model WorkflowInstance {
  id          String   @id @default(cuid())
  templateId  String
  status      String   // RUNNING, COMPLETED, FAILED
  context     Json
  log         Json[]
  startedAt   DateTime @default(now())
  completedAt DateTime?
  template    WorkflowTemplate @relation(fields: [templateId], references: [id])
}

model ClientPortalShare {
  id          String   @id @default(cuid())
  matterId    String
  token       String   @unique
  permissions Json
  expiresAt   DateTime?
  revokedAt   DateTime?
  viewCount   Int      @default(0)
  lastViewedAt DateTime?
  createdAt   DateTime @default(now())
}

model AuditLog {
  id           String   @id @default(cuid())
  firmId       String
  userId       String?
  action       String
  resourceType String
  resourceId   String?
  metadata     Json?
  ipAddress    String?
  createdAt    DateTime @default(now())
}
```

---

## 5. API Routes (New)

| Route | Method | Purpose |
|---|---|---|
| `/api/ai/chat` | POST | Global AI assistant (streaming) |
| `/api/knowledge-base` | GET/POST | List/upload KB documents |
| `/api/knowledge-base/[id]` | DELETE | Remove KB document |
| `/api/knowledge-base/search` | POST | Hybrid search over KB |
| `/api/due-diligence` | GET/POST | DD projects |
| `/api/due-diligence/[id]/analyze` | POST | Trigger bulk analysis |
| `/api/due-diligence/[id]/report` | GET | Download DD report |
| `/api/litigation` | GET/POST | Case strategies |
| `/api/litigation/[id]/deposition` | POST | Deposition analysis |
| `/api/documents/[id]/redline` | POST | Generate redlines |
| `/api/workflows` | GET/POST | Workflow templates |
| `/api/workflows/[id]/run` | POST | Manual trigger |
| `/api/portal` | GET/POST | Client portal shares |
| `/api/portal/[token]` | GET | Public portal data |
| `/api/settings/audit` | GET | Audit log with filters |
| `/api/settings/team` | GET/POST | Team members + roles |

---

## 6. Pages (New/Modified)

| Page | Status |
|---|---|
| `/` (landing) | Redesign |
| `/dashboard` | Overhaul (activity feed, health scores) |
| `/knowledge-base` | New |
| `/due-diligence` | New |
| `/due-diligence/[id]` | New |
| `/litigation` | New |
| `/litigation/[id]` | New |
| `/documents/[id]` | Add Redline tab |
| `/workflows` | New |
| `/portal` | New |
| `/settings/audit` | New |
| `/settings/team` | New |

---

## 7. Performance & Efficiency Standards

- No AI call without RAG context injection
- All AI responses stream (no full-wait spinners)
- All document processing runs in background (no request timeout risk)
- Server components for all read-heavy pages
- Supabase Realtime for live updates (no polling)
- Upstash Redis for embedding + retrieval caching
- pgvector HNSW index on KnowledgeChunk for sub-10ms vector search at scale
- Batch embedding API calls (process 100 chunks per API call, not 100 individual calls)

---

## 8. Differentiators Over Harvey AI

| Feature | Harvey AI | LexAI (After) |
|---|---|---|
| RAG Knowledge Base | Basic | Hybrid search + re-ranking + HyDE + compression |
| AI Response Speed | Full-wait | Streaming token-by-token |
| Client Portal | Not public | Built-in, zero-login client access |
| Contract Redlining | Yes | Yes + negotiation mode + playbook-driven |
| Due Diligence | Yes | Yes + cross-document consistency checks |
| Workflow Automation | Limited | Visual builder + pre-built templates |
| Litigation Support | Yes | Yes + deposition prep + timeline builder |
| Cost Model | Very expensive | Single model, cached RAG, cost-efficient |
| Dark Mode | No | Yes |
| Command Palette | No | Yes (Cmd+K) |
| Audit Logs | Enterprise only | Built-in for all tiers |
