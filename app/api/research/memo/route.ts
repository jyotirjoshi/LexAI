import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateResearchMemo } from '@/lib/anthropic';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { queryId } = body;
  if (!queryId) return NextResponse.json({ error: 'queryId required' }, { status: 400 });

  const query = await prisma.researchQuery.findUnique({ where: { id: queryId } });
  if (!query) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const citations: Array<{ case: string; citation: string }> = JSON.parse(query.citations || '[]');
  const citationStrings = citations.map((c) => `${c.case} (${c.citation})`);

  const memo = await generateResearchMemo(
    query.question,
    query.answer || '',
    citationStrings,
    query.jurisdiction || 'General'
  );

  return NextResponse.json({ memo });
}
