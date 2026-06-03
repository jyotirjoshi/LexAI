import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { legalResearch } from '@/lib/anthropic';
import { logAuditEvent } from '@/lib/audit';
import { retrieveKnowledgeContext } from '@/lib/rag';
import { hasRole } from '@/lib/rbac';
import { truncateText } from '@/lib/ai-utils';
import { cacheGet, cacheSet, cacheKey } from '@/lib/cache';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm context' }, { status: 400 });
    }

    const queries = await prisma.researchQuery.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        question: true,
        answer: true,
        citations: true,
        jurisdiction: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ queries });
  } catch (error) {
    console.error('Research fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch research history' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string; role?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm context' }, { status: 400 });
    }

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();
    const { question, jurisdiction } = body;

    if (!question?.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const ragHits = user.firmId ? await retrieveKnowledgeContext(user.firmId, question, 4) : [];
    const ragContext = ragHits.length
      ? ragHits
          .map((hit) => `- ${truncateText(hit.title, 120)}: ${truncateText(hit.content, 180)}`)
          .join('\n')
      : '';

    // Cache by (question + jurisdiction) key — 24h TTL
    const ck = cacheKey('research', question.trim(), jurisdiction || 'Federal');
    const cached = await cacheGet<ReturnType<typeof legalResearch> extends Promise<infer T> ? T : never>(ck);
    if (cached) {
      return NextResponse.json({ result: cached, cached: true });
    }

    const result = await legalResearch(
      truncateText(question, 2000),
      jurisdiction || 'Federal',
      ragContext
    );

    await cacheSet(ck, result);

    // Save to database
    const query = await prisma.researchQuery.create({
      data: {
        question: question.trim(),
        answer: result.answer,
        citations: JSON.stringify(result.citations),
        jurisdiction: jurisdiction || 'Federal',
        userId: user.id,
      },
    });

    await logAuditEvent({
      firmId: user.firmId,
      userId: user.id,
      action: 'AI_RESEARCH_QUERY',
      resourceType: 'research',
      resourceId: query.id,
        metadata: {
          jurisdiction: jurisdiction || 'Federal',
          ragHits: ragHits.map((hit) => ({ title: hit.title, score: hit.score })),
        },
    });

    return NextResponse.json({ result, query });
  } catch (error) {
    console.error('Research error:', error);
    return NextResponse.json({ error: 'Research failed. Please try again.' }, { status: 500 });
  }
}

