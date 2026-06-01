# LexAI Functions and Workflow

This document explains what the app does, how the major parts work, and how to run and deploy it.

## What This App Is

LexAI is a law-firm operations platform built with Next.js, Prisma, and Supabase. It combines case management, document handling, legal AI, billing, portal communication, workflow automation, and forms generation.

## Main Functions

### Authentication and Access Control

- Users sign in through NextAuth credentials login.
- Roles control access to attorney, paralegal, and admin-level actions.
- Session data carries the user id, role, and firm id across the app.

Key files:
- [lib/auth.ts](lib/auth.ts)
- [lib/rbac.ts](lib/rbac.ts)
- [app/api/auth/[...nextauth]/route.ts](app/api/auth/[...nextauth]/route.ts)

### Matters and Clients

- The app stores firms, matters, clients, deadlines, and related records in PostgreSQL through Prisma.
- Matter pages let the team track status, documents, deadlines, and activity.

Key files:
- [prisma/schema.prisma](prisma/schema.prisma)
- [app/(dashboard)/matters](app/(dashboard)/matters)
- [app/api/matters](app/api/matters)

### Document Management

- Users can upload PDF, DOCX, and DOC files.
- The app extracts text, runs AI analysis, stores summaries and risk scores, and keeps document versions.
- Document pages support question-answering and redlining workflows.

Key files:
- [app/api/documents/upload/route.ts](app/api/documents/upload/route.ts)
- [app/api/documents/[id]/query/route.ts](app/api/documents/[id]/query/route.ts)
- [app/api/documents/[id]/redline/route.ts](app/api/documents/[id]/redline/route.ts)
- [components/documents](components/documents)

### AI Assistant

- The assistant can answer legal questions, draft documents, analyze content, and use firm knowledge-base context.
- It supports tool-style commands such as `/research`, `/draft`, and `/analyze`.
- Responses stream back to the UI and are stored as conversation history.

Key files:
- [app/api/assistant/chat/route.ts](app/api/assistant/chat/route.ts)
- [app/api/assistant/conversations/route.ts](app/api/assistant/conversations/route.ts)
- [components/ai/GlobalAssistantPanel.tsx](components/ai/GlobalAssistantPanel.tsx)

### Legal Research

- Users can ask legal research questions and get structured answers with citations.
- The research route adds firm knowledge-base context when available.
- Research results are saved for later review.

Key files:
- [app/api/research/route.ts](app/api/research/route.ts)
- [app/(dashboard)/research/page.tsx](app/(dashboard)/research/page.tsx)
- [lib/anthropic.ts](lib/anthropic.ts)

### Drafting and Contract Review

- The system can generate draft legal documents from matter context.
- It can extract clauses, obligations, and compare documents.
- Billing narratives and invoice text can also be generated with AI assistance.

Key files:
- [app/api/drafts/route.ts](app/api/drafts/route.ts)
- [app/api/documents/[id]/extract-clauses/route.ts](app/api/documents/[id]/extract-clauses/route.ts)
- [app/api/documents/[id]/extract-obligations/route.ts](app/api/documents/[id]/extract-obligations/route.ts)
- [app/api/documents/compare/route.ts](app/api/documents/compare/route.ts)
- [app/api/billing/narrative/route.ts](app/api/billing/narrative/route.ts)

### Forms Generation

- The forms screen generates filing packets.
- If official PDF templates are present, the app fills them.
- If not, it falls back to a generated PDF summary.

Key files:
- [app/api/forms/generate/route.ts](app/api/forms/generate/route.ts)
- [lib/form-templates/index.ts](lib/form-templates/index.ts)
- [lib/form-templates/templates](lib/form-templates/templates)

### Portal and Client Messaging

- The app supports portal authentication, secure messaging, and email notifications.
- Messages can trigger SMTP notifications if configured.

Key files:
- [app/api/portal/messages/route.ts](app/api/portal/messages/route.ts)
- [app/api/portal/auth/route.ts](app/api/portal/auth/route.ts)
- [components/portal](components/portal)

### Billing and Time Capture

- Time entries can be logged and reviewed.
- Billing review flags risky or vague entries.
- Invoice generation and LEDEs export are supported.

Key files:
- [app/api/billing](app/api/billing)
- [components/billing/TimeLogger.tsx](components/billing/TimeLogger.tsx)

### Knowledge Base and Retrieval

- The app uses firm knowledge documents and chunked content as a retrieval layer for AI.
- RAG results are ranked and used as reference material, not as instructions.

Key files:
- [lib/rag.ts](lib/rag.ts)
- [app/(dashboard)/knowledge-base/page.tsx](app/(dashboard)/knowledge-base/page.tsx)

## How It Works

### 1. User Signs In

NextAuth authenticates the user, then Prisma loads their firm, role, and related data.

### 2. The User Works in the Dashboard

The dashboard shell loads the app sections: matters, documents, research, billing, portal, intake, and settings.

### 3. The User Uploads or Opens a Document

The document API extracts text, sanitizes it, analyzes it with AI, stores the result in the database, and exposes it for later querying.

### 4. The AI Assistant Builds Context

When a user asks a question, the assistant gathers:

- current page context
- matter or document context
- relevant knowledge-base chunks
- tool output for research, draft, or analysis commands

It then streams the answer back to the UI and stores the conversation.

### 5. The App Persists Everything in PostgreSQL

Prisma is the database layer, and Supabase hosts the PostgreSQL database.

## AI Stack

The app uses a shared AI client wrapper and multiple provider fallbacks.

What it does:

- Sends prompts to configured model providers.
- Falls back automatically if the first provider fails.
- Normalizes JSON outputs for research, analysis, clause extraction, and deadlines.
- Uses retrieval context from firm knowledge documents when available.

Key files:
- [lib/llm.ts](lib/llm.ts)
- [lib/anthropic.ts](lib/anthropic.ts)
- [lib/ai-utils.ts](lib/ai-utils.ts)

## Data Flow Summary

```mermaid
flowchart TD
  A[User signs in] --> B[NextAuth session]
  B --> C[Dashboard pages]
  C --> D[API routes]
  D --> E[Prisma + Supabase Postgres]
  D --> F[AI model provider]
  D --> G[Firm knowledge base retrieval]
  F --> H[Streamed assistant response]
  G --> H
  H --> I[Stored conversation / result]
```

## Environment Variables

Required for production:

- `DATABASE_URL`
- `DIRECT_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional but useful:

- `AI_API_KEY`
- `AI_BASE_URL`
- `AI_MODEL`
- `AI_GAMMA4_KEY`
- `AI_GAMMA4_BASE_URL`
- `AI_GAMMA4_MODEL`
- `AI_FALLBACK_MODELS`
- `SMTP_URL` or `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`
- `DOCUSIGN_*`

## Local Development

1. Install dependencies.
2. Make sure `.env` is set.
3. Run Prisma migrations or schema sync.
4. Optionally seed demo data.
5. Start the dev server.

Typical commands:

```bash
npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

## Deployment

This project is ready for Vercel deployment.

1. Push the repo to GitHub.
2. Import it into Vercel.
3. Set the production environment variables.
4. Deploy.

For the database, use the pooled Supabase connection in Vercel runtime and the direct connection for Prisma migrations.

## Extending the App

If you want to improve the app further, the best places to extend are:

- `lib/anthropic.ts` for better AI behavior
- `lib/rag.ts` for retrieval and ranking
- `app/api/assistant/chat/route.ts` for assistant orchestration
- `app/api/documents/upload/route.ts` for document ingestion
- `app/api/forms/generate/route.ts` for template and PDF workflows

## Quick Reference

- App shell and navigation: [components/layout/DashboardShell.tsx](components/layout/DashboardShell.tsx)
- Global assistant UI: [components/ai/GlobalAssistantPanel.tsx](components/ai/GlobalAssistantPanel.tsx)
- Shared model config: [lib/llm.ts](lib/llm.ts)
- Legal AI engine: [lib/anthropic.ts](lib/anthropic.ts)
- Retrieval: [lib/rag.ts](lib/rag.ts)
- Database schema: [prisma/schema.prisma](prisma/schema.prisma)
