import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { firmId?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  }
  const query = String(req.nextUrl.searchParams.get('q') || '').trim();

  if (!query) {
    return NextResponse.json({ documents: [] });
  }

  const documents = await prisma.$queryRaw<Array<{
    id: string;
    originalName: string;
    summary: string | null;
    riskScore: number | null;
    createdAt: Date;
    matterId: string | null;
    matterTitle: string | null;
    rank: number;
    snippet: string | null;
  }>>(Prisma.sql`
    SELECT
      d.id,
      d."originalName",
      d.summary,
      d."riskScore",
      d."createdAt",
      d."matterId",
      m.title AS "matterTitle",
      ts_rank(
        d.search_vector,
        websearch_to_tsquery('english', ${query})
      ) AS rank,
      ts_headline(
        'english',
        coalesce(d.content, ''),
        websearch_to_tsquery('english', ${query}),
        'MaxFragments=2, MinWords=8, MaxWords=20, ShortWord=3, HighlightAll=true'
      ) AS snippet
    FROM "Document" d
    INNER JOIN "User" u ON u.id = d."uploadedBy"
    LEFT JOIN "Matter" m ON m.id = d."matterId"
    WHERE u."firmId" = ${user.firmId}
      AND d.search_vector @@ websearch_to_tsquery('english', ${query})
    ORDER BY rank DESC, d."createdAt" DESC
    LIMIT 50
  `);

  return NextResponse.json({ documents });
}
