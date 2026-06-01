import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { qualifyIntake } from '@/lib/anthropic';
import { hasRole } from '@/lib/rbac';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const intakes = await prisma.intake.findMany({
    where: { firmId },
    include: { client: true },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ intakes });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; role?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { firstName, lastName, email, phone, matterType, description, source, urgency } = body;

  if (!firstName || !lastName || !email || !matterType || !description) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const qualification = await qualifyIntake(description, matterType);

  const intake = await prisma.intake.create({
    data: {
      firstName, lastName, email, phone: phone || null,
      matterType, description,
      source: source || null,
      urgency: qualification.urgency,
      status: 'NEW',
      firmId,
      aiScore: qualification.score,
      aiNotes: qualification.notes,
    },
  });

  return NextResponse.json({ intake, qualification });
}
