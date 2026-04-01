import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { calculateMatterHealth } from '@/lib/anthropic';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const matter = await prisma.matter.findUnique({
    where: { id: params.id },
    include: {
      deadlines: true,
      timeEntries: true,
      documents: { select: { id: true } },
    },
  });
  if (!matter) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const totalHours = matter.timeEntries.reduce((s, e) => s + e.hours, 0);
  const billedHours = matter.timeEntries.filter((e) => e.billed).reduce((s, e) => s + e.hours, 0);

  const health = await calculateMatterHealth({
    title: matter.title,
    status: matter.status,
    deadlines: matter.deadlines.map((d) => ({ title: d.title, dueDate: d.dueDate.toISOString(), status: d.status })),
    totalHours,
    billedHours,
    documentCount: matter.documents.length,
  });

  await prisma.matter.update({ where: { id: params.id }, data: { healthScore: health.score } });

  return NextResponse.json({ health });
}
