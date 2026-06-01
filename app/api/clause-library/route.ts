import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ clauses: [] });

  const clauses = await prisma.clause.findMany({
    where: { firmId: user.firmId },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ clauses });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { title, type, content, jurisdiction, tags } = body;

  if (!title || !type || !content) {
    return NextResponse.json({ error: 'title, type, content required' }, { status: 400 });
  }

  const clause = await prisma.clause.create({
    data: {
      title,
      type,
      content,
      jurisdiction: jurisdiction || null,
      tags: JSON.stringify(tags || []),
      firmId: user.firmId,
      createdBy: user.id,
    },
  });
  return NextResponse.json({ clause }, { status: 201 });
}
