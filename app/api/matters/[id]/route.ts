import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const matter = await prisma.matter.findUnique({
      where: { id: params.id },
      include: {
        deadlines: {
          orderBy: { dueDate: 'asc' },
        },
        documents: {
          select: {
            id: true,
            originalName: true,
            filename: true,
            mimeType: true,
            size: true,
            riskScore: true,
            summary: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        timeEntries: {
          include: {
            user: { select: { name: true } },
          },
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!matter) {
      return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
    }

    return NextResponse.json({ matter });
  } catch (error) {
    console.error('Matter fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch matter' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    const matter = await prisma.matter.update({
      where: { id: params.id },
      data: {
        title: body.title,
        type: body.type,
        status: body.status,
        clientName: body.clientName,
        jurisdiction: body.jurisdiction,
        description: body.description,
      },
    });

    return NextResponse.json({ matter });
  } catch (error) {
    console.error('Matter update error:', error);
    return NextResponse.json({ error: 'Failed to update matter' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await prisma.matter.delete({ where: { id: params.id } });
    return NextResponse.json({ message: 'Matter deleted' });
  } catch (error) {
    console.error('Matter delete error:', error);
    return NextResponse.json({ error: 'Failed to delete matter' }, { status: 500 });
  }
}
