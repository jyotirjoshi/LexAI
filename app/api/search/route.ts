/**
 * /api/search — Global full-text search across all firm entities
 *
 * Searches: matters, clients, documents, knowledge base, research queries
 * Uses PostgreSQL ILIKE + tsvector for relevance-ranked results
 * Firm-scoped, authenticated
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { Prisma } from '@prisma/client';

type SearchCategory = 'all' | 'matters' | 'clients' | 'documents' | 'knowledge' | 'research';

interface SearchResult {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  status?: string;
  url: string;
  highlight?: string;
  score?: number;
}

function highlight(text: string | null | undefined, query: string, maxLen = 120): string {
  if (!text) return '';
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) return text.slice(0, maxLen) + (text.length > maxLen ? '…' : '');
  const start = Math.max(0, idx - 40);
  const end = Math.min(text.length, idx + query.length + 80);
  const snippet = text.slice(start, end);
  return (start > 0 ? '…' : '') + snippet + (end < text.length ? '…' : '');
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const q = req.nextUrl.searchParams.get('q')?.trim() || '';
  const category = (req.nextUrl.searchParams.get('category') || 'all') as SearchCategory;
  const limitParam = Math.min(Number(req.nextUrl.searchParams.get('limit') || '20'), 50);

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [], total: 0, query: q });
  }

  const results: SearchResult[] = [];
  const firmId = user.firmId;
  const perCategory = Math.ceil(limitParam / 4);

  // ── Matters ──────────────────────────────────────────────────────────────
  if (category === 'all' || category === 'matters') {
    try {
      const matters = await prisma.$queryRaw<Array<{
        id: string;
        title: string;
        clientName: string;
        status: string;
        type: string;
        description: string | null;
        rank: number;
      }>>(Prisma.sql`
        SELECT id, title, "clientName", status, type, description,
               ts_rank(
                 to_tsvector('english', concat_ws(' ', title, "clientName", COALESCE(description, ''))),
                 plainto_tsquery('english', ${q})
               ) + CASE WHEN lower(title) LIKE ${`%${q.toLowerCase()}%`} THEN 1 ELSE 0 END AS rank
        FROM "Matter"
        WHERE "firmId" = ${firmId}
          AND (
            to_tsvector('english', concat_ws(' ', title, "clientName", COALESCE(description, '')))
              @@ plainto_tsquery('english', ${q})
            OR lower(title) LIKE ${`%${q.toLowerCase()}%`}
            OR lower("clientName") LIKE ${`%${q.toLowerCase()}%`}
          )
        ORDER BY rank DESC
        LIMIT ${perCategory}
      `);

      for (const m of matters) {
        results.push({
          id: m.id,
          type: 'matter',
          title: m.title,
          subtitle: `${m.clientName} · ${m.type}`,
          status: m.status,
          url: `/matters/${m.id}`,
          highlight: highlight(m.description, q),
          score: Number(m.rank),
        });
      }
    } catch {
      // FTS not available, fallback
      const matters = await prisma.matter.findMany({
        where: {
          firmId,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { clientName: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perCategory,
        select: { id: true, title: true, clientName: true, status: true, type: true, description: true },
      });
      for (const m of matters) {
        results.push({
          id: m.id,
          type: 'matter',
          title: m.title,
          subtitle: `${m.clientName} · ${m.type}`,
          status: m.status,
          url: `/matters/${m.id}`,
          highlight: highlight(m.description, q),
        });
      }
    }
  }

  // ── Clients ───────────────────────────────────────────────────────────────
  if (category === 'all' || category === 'clients') {
    try {
      const clients = await prisma.$queryRaw<Array<{
        id: string;
        name: string;
        email: string | null;
        company: string | null;
        status: string;
        type: string;
      }>>(Prisma.sql`
        SELECT id, name, email, company, status, type
        FROM "Client"
        WHERE "firmId" = ${firmId}
          AND (
            lower(name) LIKE ${`%${q.toLowerCase()}%`}
            OR lower(COALESCE(email, '')) LIKE ${`%${q.toLowerCase()}%`}
            OR lower(COALESCE(company, '')) LIKE ${`%${q.toLowerCase()}%`}
          )
        LIMIT ${perCategory}
      `);

      for (const c of clients) {
        results.push({
          id: c.id,
          type: 'client',
          title: c.name,
          subtitle: [c.company, c.email].filter(Boolean).join(' · ') || c.type,
          status: c.status,
          url: `/clients/${c.id}`,
        });
      }
    } catch {
      const clients = await prisma.client.findMany({
        where: {
          firmId,
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            { company: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perCategory,
        select: { id: true, name: true, email: true, company: true, status: true, type: true },
      });
      for (const c of clients) {
        results.push({ id: c.id, type: 'client', title: c.name, status: c.status, url: `/clients/${c.id}` });
      }
    }
  }

  // ── Documents ─────────────────────────────────────────────────────────────
  if (category === 'all' || category === 'documents') {
    try {
      const documents = await prisma.$queryRaw<Array<{
        id: string;
        originalName: string;
        mimeType: string;
        summary: string | null;
        matter_title: string | null;
        rank: number;
      }>>(Prisma.sql`
        SELECT d.id, d."originalName", d."mimeType", d.summary,
               m.title AS matter_title,
               ts_rank(
                 to_tsvector('english', concat_ws(' ', d."originalName", COALESCE(d.summary, ''))),
                 plainto_tsquery('english', ${q})
               ) AS rank
        FROM "Document" d
        JOIN "User" u ON u.id = d."uploadedBy"
        LEFT JOIN "Matter" m ON m.id = d."matterId"
        WHERE u."firmId" = ${firmId}
          AND (
            to_tsvector('english', concat_ws(' ', d."originalName", COALESCE(d.summary, '')))
              @@ plainto_tsquery('english', ${q})
            OR lower(d."originalName") LIKE ${`%${q.toLowerCase()}%`}
          )
        ORDER BY rank DESC
        LIMIT ${perCategory}
      `);

      for (const d of documents) {
        results.push({
          id: d.id,
          type: 'document',
          title: d.originalName,
          subtitle: d.matter_title ? `In: ${d.matter_title}` : 'Firm library',
          url: `/documents/${d.id}`,
          highlight: highlight(d.summary, q),
          score: Number(d.rank),
        });
      }
    } catch {
      const documents = await prisma.document.findMany({
        where: {
          uploader: { firmId },
          OR: [
            { originalName: { contains: q, mode: 'insensitive' } },
            { summary: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perCategory,
        select: { id: true, originalName: true, mimeType: true, summary: true, matter: { select: { title: true } }, matterId: true },
      });
      for (const d of documents) {
        results.push({
          id: d.id,
          type: 'document',
          title: d.originalName,
          subtitle: d.matter?.title ? `In: ${d.matter.title}` : 'Firm library',
          url: `/documents/${d.id}`,
          highlight: highlight(d.summary, q),
        });
      }
    }
  }

  // ── Knowledge Base ─────────────────────────────────────────────────────────
  if (category === 'all' || category === 'knowledge') {
    try {
      const kbDocs = await prisma.$queryRaw<Array<{
        id: string;
        title: string;
        practiceArea: string | null;
        status: string;
      }>>(Prisma.sql`
        SELECT DISTINCT kd.id, kd.title, kd."practiceArea", kd.status
        FROM "KnowledgeDocument" kd
        LEFT JOIN "KnowledgeChunk" kc ON kc."documentId" = kd.id
        WHERE kd."firmId" = ${firmId}
          AND kd.status = 'INDEXED'
          AND (
            lower(kd.title) LIKE ${`%${q.toLowerCase()}%`}
            OR lower(COALESCE(kd."practiceArea", '')) LIKE ${`%${q.toLowerCase()}%`}
            OR (kc.content IS NOT NULL AND lower(kc.content) LIKE ${`%${q.toLowerCase()}%`})
          )
        LIMIT ${perCategory}
      `);

      for (const k of kbDocs) {
        results.push({
          id: k.id,
          type: 'knowledge',
          title: k.title,
          subtitle: k.practiceArea || 'General',
          url: `/knowledge-base/${k.id}`,
        });
      }
    } catch {
      // skip
    }
  }

  // ── Research ───────────────────────────────────────────────────────────────
  if (category === 'all' || category === 'research') {
    const research = await prisma.researchQuery.findMany({
      where: {
        userId: user.id,
        OR: [
          { question: { contains: q, mode: 'insensitive' } },
          { answer: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: perCategory,
      select: { id: true, question: true, jurisdiction: true, createdAt: true },
    });
    for (const r of research) {
      results.push({
        id: r.id,
        type: 'research',
        title: r.question.slice(0, 80),
        subtitle: r.jurisdiction || 'General',
        url: `/research`,
        highlight: highlight(r.question, q),
      });
    }
  }

  // Sort by score descending (results without score go last)
  results.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return NextResponse.json({
    results: results.slice(0, limitParam),
    total: results.length,
    query: q,
    categories: {
      matters: results.filter((r) => r.type === 'matter').length,
      clients: results.filter((r) => r.type === 'client').length,
      documents: results.filter((r) => r.type === 'document').length,
      knowledge: results.filter((r) => r.type === 'knowledge').length,
      research: results.filter((r) => r.type === 'research').length,
    },
  });
}
