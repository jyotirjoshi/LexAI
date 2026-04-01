import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { queryDocument } from '@/lib/anthropic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { question } = body;

    if (!question?.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      select: { content: true, originalName: true, summary: true },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    const content = document.content || document.summary || `Document: ${document.originalName}`;
    const answer = await queryDocument(content, question);

    return NextResponse.json({ answer });
  } catch (error) {
    console.error('Document query error:', error);
    return NextResponse.json({ error: 'Query failed. Please try again.' }, { status: 500 });
  }
}
