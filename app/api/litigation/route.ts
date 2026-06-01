import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

function buildStrategy(facts: string, opposingArguments: string) {
  const factsPreview = facts.slice(0, 500);
  const opposingPreview = opposingArguments.slice(0, 300);

  return {
    caseTheory: `Core theory: ${factsPreview || 'Facts pending'} supports a coherent liability and causation narrative if framed chronologically and tied to documentary proof.`,
    strongestArguments: [
      'Anchor liability to documentary admissions and timeline consistency.',
      'Use burden-shifting where statutory or contractual presumptions apply.',
      'Exploit opposing party credibility gaps and contradictory statements.',
    ],
    weaknesses: [
      'Causation chain may be contested if expert support is thin.',
      'Damages quantification might face admissibility challenges.',
      'Potential procedural objections to late-disclosed evidence.',
    ],
    precedents: [
      'Illustrative precedent: party admissions in written correspondence can outweigh later testimony.',
      'Illustrative precedent: courts disfavor inconsistent pleadings without substantiation.',
      `Opposition focus to rebut: ${opposingPreview || 'No opposing arguments provided'}`,
    ],
  };
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const cases = await prisma.litigationCase.findMany({
    where: { firmId: user.firmId },
    include: { depositions: true },
    orderBy: { updatedAt: 'desc' },
  });

  return NextResponse.json({ cases });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const name = String(body.name || '').trim();
  const jurisdiction = String(body.jurisdiction || '').trim();
  const facts = String(body.facts || '');
  const opposingArguments = String(body.opposingArguments || '');

  if (!name || !jurisdiction) {
    return NextResponse.json({ error: 'name and jurisdiction are required' }, { status: 400 });
  }

  const strategy = buildStrategy(facts, opposingArguments);

  const litigationCase = await prisma.litigationCase.create({
    data: {
      firmId: user.firmId,
      name,
      jurisdiction,
      facts,
      strategy: JSON.stringify(strategy),
    },
  });

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'LITIGATION_STRATEGY_CREATE',
    resourceType: 'litigation_case',
    resourceId: litigationCase.id,
    metadata: { name, jurisdiction },
  });

  return NextResponse.json({ case: litigationCase, strategy });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const caseId = String(body.caseId || '');
  const witnessName = String(body.witnessName || 'Witness');
  const transcript = String(body.transcript || '');

  if (!caseId || !transcript.trim()) {
    return NextResponse.json({ error: 'caseId and transcript are required' }, { status: 400 });
  }

  const litigationCase = await prisma.litigationCase.findFirst({
    where: { id: caseId, firmId: user.firmId },
    select: { id: true },
  });

  if (!litigationCase) {
    return NextResponse.json({ error: 'Case not found' }, { status: 404 });
  }

  const lines = transcript.split('\n').map((l) => l.trim()).filter(Boolean);
  const admissions = lines.filter((l) => /admit|agreed|yes|correct/i.test(l)).slice(0, 8);
  const inconsistencies = lines.filter((l) => /however|but|contradict|changed/i.test(l)).slice(0, 8);

  const analysis = {
    keyAdmissions: admissions,
    inconsistencies,
    recommendation: 'Use admissions for impeachment and timeline locking in cross-examination.',
  };

  const deposition = await prisma.depositionAnalysis.create({
    data: {
      caseId,
      witnessName,
      analysis: JSON.stringify(analysis),
    },
  });

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DEPOSITION_ANALYSIS_CREATE',
    resourceType: 'litigation_case',
    resourceId: caseId,
    metadata: { witnessName, lines: lines.length },
  });

  return NextResponse.json({ deposition, analysis });
}
