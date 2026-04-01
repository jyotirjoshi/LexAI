import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { calculateCourtDeadlines } from '@/lib/anthropic';

export async function POST(req: NextRequest, { params: _ }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { eventType, eventDate, jurisdiction, courtType } = body;
  if (!eventType || !eventDate || !jurisdiction) return NextResponse.json({ error: 'Missing fields' }, { status: 400 });

  const deadlines = await calculateCourtDeadlines(eventDate, eventType, jurisdiction, courtType || 'Civil Court');
  return NextResponse.json({ deadlines });
}
