import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { generateDraft } from '@/lib/anthropic';
import { hasRole } from '@/lib/rbac';
import { canViewMatter } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm context' }, { status: 400 });
    }

    const drafts = await prisma.draft.findMany({
      where: { user: { firmId: user.firmId } },
      include: {
        matter: { select: { id: true, title: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({ drafts });
  } catch (error) {
    console.error('Drafts fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch drafts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string; firmName?: string; role?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm context' }, { status: 400 });
    }

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { type, matterId, title, context } = body;

    if (!type || !context) {
      return NextResponse.json({ error: 'Type and context are required' }, { status: 400 });
    }

    if (matterId) {
      const matter = await prisma.matter.findUnique({
        where: { id: String(matterId) },
        select: { id: true, firmId: true, assignedTo: true },
      });

      if (!matter) {
        return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
      }

      if (!canViewMatter(user, matter)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    // Get firm voice profile
    let voiceProfile = 'Professional legal firm. Formal tone. Precise and clear language.';
    if (user.firmId) {
      const firm = await prisma.firm.findUnique({
        where: { id: user.firmId },
        select: { voiceProfile: true, name: true },
      });
      if (firm?.voiceProfile) {
        voiceProfile = `${firm.name}: ${JSON.stringify(JSON.parse(firm.voiceProfile))}`;
      }
    }

    const content = await generateDraft(type, context, voiceProfile);

    const draft = await prisma.draft.create({
      data: {
        title: title || `${type} - ${new Date().toLocaleDateString()}`,
        type,
        content,
        matterId: matterId || null,
        userId: user.id,
      },
      include: {
        matter: { select: { id: true, title: true } },
      },
    });

    return NextResponse.json({ draft });
  } catch (error) {
    console.error('Draft generation error:', error);
    return NextResponse.json({ error: 'Draft generation failed. Please try again.' }, { status: 500 });
  }
}

