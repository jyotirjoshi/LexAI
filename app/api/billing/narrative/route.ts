import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { generateBillingNarrative } from '@/lib/anthropic';
import { hasRole } from '@/lib/rbac';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { firmId?: string; role?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm' }, { status: 400 });
    }
    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { description, matter, hours } = body;

    if (!description) {
      return NextResponse.json({ error: 'Description is required' }, { status: 400 });
    }

    const narrative = await generateBillingNarrative(
      description,
      matter || 'General',
      parseFloat(hours) || 1
    );

    return NextResponse.json({ narrative });
  } catch (error) {
    console.error('Narrative generation error:', error);
    return NextResponse.json({ error: 'Failed to generate narrative' }, { status: 500 });
  }
}

