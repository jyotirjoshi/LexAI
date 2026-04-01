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

    const deadlines = await prisma.deadline.findMany({
      where: { matterId: params.id },
      orderBy: { dueDate: 'asc' },
    });

    return NextResponse.json({ deadlines });
  } catch (error) {
    console.error('Deadlines fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch deadlines' }, { status: 500 });
  }
}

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
    const { title, description, dueDate, priority, dependsOn } = body;

    if (!title || !dueDate) {
      return NextResponse.json({ error: 'Title and due date are required' }, { status: 400 });
    }

    // Verify matter exists
    const matter = await prisma.matter.findUnique({ where: { id: params.id } });
    if (!matter) {
      return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
    }

    const deadline = await prisma.deadline.create({
      data: {
        title,
        description: description || null,
        dueDate: new Date(dueDate),
        status: 'PENDING',
        priority: priority || 'MEDIUM',
        matterId: params.id,
        dependsOn: JSON.stringify(dependsOn || []),
        reminders: JSON.stringify([{ days: 1, sent: false }, { days: 3, sent: false }]),
      },
    });

    return NextResponse.json({ deadline }, { status: 201 });
  } catch (error) {
    console.error('Deadline create error:', error);
    return NextResponse.json({ error: 'Failed to create deadline' }, { status: 500 });
  }
}
