import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { qualifyIntake } from '@/lib/anthropic';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const intake = await prisma.intake.findUnique({ where: { id: params.id }, include: { client: true } });
  if (!intake) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ intake });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const intake = await prisma.intake.update({ where: { id: params.id }, data: body });
  return NextResponse.json({ intake });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  // POST to /api/intake/[id] with action=qualify or action=convert
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  const firmId = user.firmId;
  const body = await req.json();

  const intake = await prisma.intake.findUnique({ where: { id: params.id } });
  if (!intake) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (body.action === 'qualify') {
    const qualification = await qualifyIntake(intake.description, intake.matterType);
    const updated = await prisma.intake.update({
      where: { id: params.id },
      data: { aiScore: qualification.score, aiNotes: qualification.notes, urgency: qualification.urgency },
    });
    return NextResponse.json({ intake: updated, qualification });
  }

  if (body.action === 'convert') {
    // Create client + matter from intake
    const client = await prisma.client.create({
      data: {
        name: `${intake.firstName} ${intake.lastName}`,
        email: intake.email,
        phone: intake.phone,
        type: 'INDIVIDUAL',
        status: 'ACTIVE',
        firmId: firmId!,
      },
    });
    const matter = await prisma.matter.create({
      data: {
        title: `${intake.matterType} — ${intake.firstName} ${intake.lastName}`,
        type: intake.matterType as string,
        status: 'OPEN',
        clientName: `${intake.firstName} ${intake.lastName}`,
        description: intake.description,
        firmId: firmId!,
        clientId: client.id,
      },
    });
    await prisma.intake.update({ where: { id: params.id }, data: { status: 'CONVERTED', clientId: client.id } });
    return NextResponse.json({ client, matter });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
