 AI-native legal operations platform for law firms.
  LexAI combines matter management, document intelligence, legal research, drafting, billing, compliance workflows, and
  client portal capabilities in one system.

  ## What This Project Is

  LexAI is a full-stack Next.js application designed to run a legal practice end-to-end:

  - Manage firms, users, clients, and matters
  - Upload and analyze legal documents
  - Run AI-assisted research and drafting
  - Track time and billing
  - Support compliance-heavy workflows (conflicts, trust, KYC, audits)
  - Expose API routes for integrations and automation

  ## How LexAI Works

  1. Users authenticate and access role-based dashboard areas.
  2. Core records (Firm, User, Client, Matter, Document, TimeEntry, Invoice, etc.) are stored in PostgreSQL via Prisma.
  3. Document endpoints process uploads and store extracted content/chunks for downstream features.
  4. AI endpoints support research, drafting, extraction, and assistant workflows using configured providers.
  5. Dashboard modules read/write through API routes, keeping data in one connected model.

  ## Tech Stack

  - Next.js 14 (App Router)
  - React 18 + TypeScript
  - Prisma ORM
  - PostgreSQL (Supabase-compatible)
  - NextAuth
  - Tailwind CSS
  - Vitest

  ## Project Structure

  ```text
  app/
    (auth)/
    (dashboard)/
    api/
    portal/
    signatures/
  components/
  lib/
  prisma/
  scripts/
  tests/
  types/

  ## Prerequisites

  - Node.js 18+ (Node 20 LTS recommended)
  - npm
  - PostgreSQL database (or Supabase Postgres)

  ## Environment Setup

  Create local env file from template:

  # macOS/Linux
  cp .env.example .env.local

  # Windows PowerShell
  Copy-Item .env.example .env.local

  Set required values in .env.local:

  - NEXTAUTH_URL
  - NEXTAUTH_SECRET
  - DATABASE_URL
  - DIRECT_URL

  Optional integrations (enable as needed):

  - Supabase keys
  - Upstash Redis
  - AI provider keys
  - DocuSign
  - SMTP
  - Xero / QuickBooks

  ## Run Locally

  npm install
  npx prisma generate
  npx prisma db push
  npm run db:seed   # optional demo data
  npm run dev

  App URL: http://localhost:3000

  ## Scripts

   Command               Purpose
  ━━━━━━━━━━━━━━━━━━━━  ━━━━━━━━━━━━━━━━━━━━━━━━━
   npm run dev           Start dev server
  ────────────────────  ─────────────────────────
   npm run build         Build for production
  ────────────────────  ─────────────────────────
   npm run start         Run production server
  ────────────────────  ─────────────────────────
   npm run test          Run test suite
  ────────────────────  ─────────────────────────
   npm run test:watch    Run tests in watch mode
  ────────────────────  ─────────────────────────
   npm run db:push       Push Prisma schema
  ────────────────────  ─────────────────────────
   npm run db:studio     Open Prisma Studio
  ────────────────────  ─────────────────────────
   npm run db:seed       Seed demo data

  ## Deployment

  This repo includes vercel.json for Vercel.
  Build command is configured to generate Prisma client and build Next.js.

  ## Security Notes

  - Do not commit .env.local
  - Rotate secrets for production
  - Use least-privilege keys for external services

  ## License

  No license file is currently included in this repository.
