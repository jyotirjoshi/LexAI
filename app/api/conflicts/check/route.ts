import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

type ConflictSeverity = 'CLEAR' | 'POTENTIAL' | 'CONFLICT';

interface ConflictHit {
  source: 'CLIENT' | 'MATTER' | 'INTAKE' | 'TIME_ENTRY';
  entityId: string;
  label: string;
  score: number;
  matchField: string;
  details: string;
  severity: ConflictSeverity;
}

function cleanText(value: unknown): string {
  return String(value || '').trim();
}

function determineSeverity(score: number): ConflictSeverity {
  if (score >= 0.8) return 'CONFLICT';
  if (score >= 0.55) return 'POTENTIAL';
  return 'CLEAR';
}

async function searchTerm(firmId: string, term: string): Promise<ConflictHit[]> {
  if (!term) return [];

  const clientRows = await prisma.$queryRaw<Array<{ source: string; entityId: string; label: string; score: number; matchField: string; details: string }>>
  (Prisma.sql`
    SELECT 'CLIENT'::text AS source,
           c.id AS "entityId",
           c.name AS label,
           similarity(lower(c.name), lower(${term})) AS score,
           'name'::text AS "matchField",
           COALESCE(c.company, c.email, '') AS details
    FROM "Client" c
    WHERE c."firmId" = ${firmId}
      AND (similarity(lower(c.name), lower(${term})) > 0.35 OR c.name ILIKE ${`%${term}%`})
    ORDER BY score DESC
    LIMIT 5
  `);

  const matterRows = await prisma.$queryRaw<Array<{ source: string; entityId: string; label: string; score: number; matchField: string; details: string }>>
  (Prisma.sql`
    SELECT 'MATTER'::text AS source,
           m.id AS "entityId",
           m.title AS label,
           similarity(lower(concat_ws(' ', m.title, m.clientName, COALESCE(m.description, ''))), lower(${term})) AS score,
           'title/clientName/description'::text AS "matchField",
           COALESCE(m.jurisdiction, '') AS details
    FROM "Matter" m
    WHERE m."firmId" = ${firmId}
      AND (similarity(lower(concat_ws(' ', m.title, m.clientName, COALESCE(m.description, ''))), lower(${term})) > 0.3 OR m.title ILIKE ${`%${term}%`} OR m.clientName ILIKE ${`%${term}%`})
    ORDER BY score DESC
    LIMIT 5
  `);

  const intakeRows = await prisma.$queryRaw<Array<{ source: string; entityId: string; label: string; score: number; matchField: string; details: string }>>
  (Prisma.sql`
    SELECT 'INTAKE'::text AS source,
           i.id AS "entityId",
           concat_ws(' ', i.firstName, i.lastName) AS label,
           similarity(lower(concat_ws(' ', i.firstName, i.lastName, i.email, COALESCE(i.description, ''))), lower(${term})) AS score,
           'name/email/description'::text AS "matchField",
           COALESCE(i.matterType, '') AS details
    FROM "Intake" i
    WHERE i."firmId" = ${firmId}
      AND (similarity(lower(concat_ws(' ', i.firstName, i.lastName, i.email, COALESCE(i.description, ''))), lower(${term})) > 0.3 OR i.firstName ILIKE ${`%${term}%`} OR i.lastName ILIKE ${`%${term}%`})
    ORDER BY score DESC
    LIMIT 5
  `);

  const timeEntryRows = await prisma.$queryRaw<Array<{ source: string; entityId: string; label: string; score: number; matchField: string; details: string }>>
  (Prisma.sql`
    SELECT 'TIME_ENTRY'::text AS source,
           t.id AS "entityId",
           t.description AS label,
           similarity(lower(concat_ws(' ', t.description, COALESCE(t.narrative, ''))), lower(${term})) AS score,
           'description/narrative'::text AS "matchField",
           COALESCE(t.matterId, '') AS details
    FROM "TimeEntry" t
    JOIN "Matter" m ON m.id = t."matterId"
    WHERE m."firmId" = ${firmId}
      AND (similarity(lower(concat_ws(' ', t.description, COALESCE(t.narrative, ''))), lower(${term})) > 0.3 OR t.description ILIKE ${`%${term}%`} OR COALESCE(t.narrative, '') ILIKE ${`%${term}%`})
    ORDER BY score DESC
    LIMIT 5
  `);

  return [...clientRows, ...matterRows, ...intakeRows, ...timeEntryRows]
    .map((row) => ({
      source: row.source as ConflictHit['source'],
      entityId: row.entityId,
      label: row.label,
      score: Number(row.score || 0),
      matchField: row.matchField,
      details: row.details,
      severity: determineSeverity(Number(row.score || 0)),
    }))
    .filter((hit) => hit.severity !== 'CLEAR');
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole((session.user as { role?: string }).role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const checks = await prisma.conflictCheck.findMany({
    where: { firmId: user.firmId },
    orderBy: { checkedAt: 'desc' },
    take: 20,
    include: { matter: { select: { id: true, title: true } }, checkedBy: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ checks });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; email?: string | null };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated with current user' }, { status: 400 });

  const body = await req.json();
  const newClientName = cleanText(body.newClientName);
  const opposingParty = cleanText(body.opposingParty);
  const relatedEntities = Array.isArray(body.relatedEntities)
    ? body.relatedEntities.map(cleanText).filter(Boolean)
    : String(body.relatedEntities || '')
        .split(',')
        .map(cleanText)
        .filter(Boolean);
  const matterDescription = cleanText(body.matterDescription);
  const matterId = cleanText(body.matterId) || null;
  const waiverDocument = cleanText(body.waiverDocument) || null;

  const terms = [newClientName, opposingParty, matterDescription, ...relatedEntities].filter(Boolean);
  if (terms.length === 0) {
    return NextResponse.json({ error: 'At least one search term is required' }, { status: 400 });
  }

  const resultMap = new Map<string, ConflictHit>();
  for (const term of terms) {
    const hits = await searchTerm(user.firmId, term);
    for (const hit of hits) {
      const key = `${hit.source}:${hit.entityId}`;
      const existing = resultMap.get(key);
      if (!existing || hit.score > existing.score) {
        resultMap.set(key, hit);
      }
    }
  }

  const results = Array.from(resultMap.values()).sort((left, right) => right.score - left.score);
  const overallSeverity: ConflictSeverity = results.some((hit) => hit.severity === 'CONFLICT')
    ? 'CONFLICT'
    : results.some((hit) => hit.severity === 'POTENTIAL')
      ? 'POTENTIAL'
      : 'CLEAR';

  const saved = await prisma.conflictCheck.create({
    data: {
      firmId: user.firmId,
      matterId,
      checkedById: user.id,
      inputData: JSON.stringify({ newClientName, opposingParty, relatedEntities, matterDescription, matterId }),
      result: JSON.stringify({ overallSeverity, results }),
      cleared: overallSeverity === 'CLEAR',
      waiverDocument,
    },
    include: {
      matter: { select: { id: true, title: true } },
      checkedBy: { select: { id: true, name: true, email: true } },
    },
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'CONFLICT_CHECK_CREATE',
    resourceType: 'ConflictCheck',
    resourceId: saved.id,
    after: { overallSeverity, resultCount: results.length, matterId },
  });

  return NextResponse.json({
    conflictCheck: saved,
    overallSeverity,
    results,
  });
}
