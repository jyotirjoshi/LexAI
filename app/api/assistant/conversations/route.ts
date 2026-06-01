import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const conversationId = req.nextUrl.searchParams.get('conversationId');

  if (conversationId) {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: conversationId, userId: user.id },
      select: { id: true },
    });

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    const messages = await prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json({ messages });
  }

  const conversations = await prisma.aiConversation.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: 'desc' },
    take: 30,
  });

  return NextResponse.json({ conversations });
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const conversation = await prisma.aiConversation.create({
    data: {
      userId: user.id,
      title: 'New chat',
    },
  });

  return NextResponse.json({ conversation });
}
