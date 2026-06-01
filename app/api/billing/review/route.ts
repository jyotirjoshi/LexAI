import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { reviewBillingEntries } from '@/lib/anthropic';
import { hasRole } from '@/lib/rbac';

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const entries = await prisma.timeEntry.findMany({
    where: {
      userId: user.id,
      billed: false,
      billable: true,
      matter: { firmId: user.firmId },
    },
    include: { matter: true },
    orderBy: { date: 'desc' },
    take: 50,
  });

  if (entries.length === 0) return NextResponse.json({ result: { entries: [], totalWriteOffRisk: 0, summary: 'No unbilled entries found.' } });

  const result = await reviewBillingEntries(
    entries.map((e) => ({ id: e.id, description: e.description, hours: e.hours, rate: e.rate || 350, narrative: e.narrative || undefined }))
  );

  return NextResponse.json({ result });
}
