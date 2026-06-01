# Supabase Setup for LexAI

This project uses Supabase Postgres through Prisma.

## What you need in Supabase

- A Supabase project
- A pooled database URL for runtime connections
- A direct database URL for migrations and seeding
- Optional client keys if you use the browser Supabase SDK

## Required environment variables

Set these in your local `.env` and in Vercel environment settings:

```env
DATABASE_URL=postgresql://postgres.YOUR_PROJECT_REF:YOUR_PASSWORD@aws-0-YOUR-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres
NEXTAUTH_URL=https://your-vercel-domain.vercel.app
NEXTAUTH_SECRET=your-long-random-secret
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## Local MCP config

The repo now points the local Supabase MCP config at the active project ref in [.mcp.json](../.mcp.json).

## Recommended setup flow

1. Create or open your Supabase project.
2. Copy the pooled and direct connection strings into `.env` and Vercel.
3. Run `npx prisma migrate deploy` against Supabase.
4. Run `npm run db:seed` if you want the demo dataset.
5. Deploy to Vercel.

## Notes

- If the pooled `DATABASE_URL` is unreachable on your local machine, use the direct Supabase URL for local development and keep the pooled URL for Vercel/runtime.
- Use the pooled URL in `DATABASE_URL` for the app runtime.
- Use the direct URL in `DIRECT_URL` for Prisma migrations and seeding.
- Keep the service role key server-side only.