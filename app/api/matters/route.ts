import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

    const matters = await prisma.matter.findMany({
      where: { firmId: user.firmId },
      include: {
        _count: {
          select: {
            documents: true,
            deadlines: true,
            timeEntries: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({ matters });
  } catch (error) {
    console.error('Matters fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch matters' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm associated with user' }, { status: 400 });
    }

    const body = await req.json();
    const { title, type, clientName, jurisdiction, description, status } = body;

    if (!title || !type || !clientName) {
      return NextResponse.json({ error: 'Title, type, and client name are required' }, { status: 400 });
    }

    const matter = await prisma.matter.create({
      data: {
        title,
        type,
        status: status || 'OPEN',
        clientName,
        jurisdiction: jurisdiction || null,
        description: description || null,
        firmId: user.firmId,
        assignedTo: user.id,
      },
      include: {
        _count: {
          select: {
            documents: true,
            deadlines: true,
            timeEntries: true,
          },
        },
      },
    });

    return NextResponse.json({ matter }, { status: 201 });
  } catch (error) {
    console.error('Matter create error:', error);
    return NextResponse.json({ error: 'Failed to create matter' }, { status: 500 });
  }
}

