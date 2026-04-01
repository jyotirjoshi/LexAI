import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { extractClauses } from '@/lib/anthropic';

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const doc = await prisma.document.findUnique({ where: { id: params.id } });
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  // Delete existing extractions
  await prisma.clauseExtraction.deleteMany({ where: { documentId: params.id } });

  const clauses = await extractClauses(doc.content || doc.originalName);

  const saved = await Promise.all(
    clauses.map(c =>
      prisma.clauseExtraction.create({
        data: {
          documentId: params.id,
          clauseType: c.clauseType,
          content: c.content,
          riskLevel: c.riskLevel,
          notes: c.notes || null,
          isDeviation: c.isDeviation,
        },
      })
    )
  );

  return NextResponse.json({ extractions: saved });
}
