import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { legalResearch } from '@/lib/anthropic';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string };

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

    const user = session.user as { id: string };
    const body = await req.json();
    const { question, jurisdiction } = body;

    if (!question?.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const result = await legalResearch(question, jurisdiction || 'Federal');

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

    return NextResponse.json({ result, query });
  } catch (error) {
    console.error('Research error:', error);
    return NextResponse.json({ error: 'Research failed. Please try again.' }, { status: 500 });
  }
}

