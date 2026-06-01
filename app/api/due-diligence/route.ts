import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

function extractDefinedTerms(text: string): string[] {
  const regex = /"([A-Z][A-Za-z0-9\s]{2,40})"/g;
  const quoted: string[] = [];
  let match: RegExpExecArray | null = regex.exec(text);
  while (match) {
    quoted.push(match[1]);
    match = regex.exec(text);
  }
  return Array.from(new Set(quoted)).slice(0, 60);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const projects = await prisma.dueDiligenceProject.findMany({
    where: { firmId: user.firmId },
    orderBy: { createdAt: 'desc' },
    include: { documents: true },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const name = String(body.name || '').trim();
  const dealType = String(body.dealType || 'General').trim();

  if (!name) return NextResponse.json({ error: 'Project name required' }, { status: 400 });

  const project = await prisma.dueDiligenceProject.create({
    data: {
      firmId: user.firmId,
      name,
      dealType,
      status: 'ACTIVE',
    },
  });

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DD_PROJECT_CREATE',
    resourceType: 'due_diligence',
    resourceId: project.id,
    metadata: { name, dealType },
  });

  return NextResponse.json({ project });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const projectId = String(body.projectId || '');
  const documentIds = Array.isArray(body.documentIds) ? body.documentIds.map(String) : [];

  if (!projectId || documentIds.length === 0) {
    return NextResponse.json({ error: 'projectId and documentIds are required' }, { status: 400 });
  }

  const project = await prisma.dueDiligenceProject.findFirst({
    where: { id: projectId, firmId: user.firmId },
    select: { id: true },
  });

  if (!project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const docs = await prisma.document.findMany({
    where: {
      id: { in: documentIds },
      uploader: { firmId: user.firmId },
    },
    select: { id: true, originalName: true, content: true, summary: true, riskScore: true },
  });

  const termsByDoc = docs.map((d) => ({
    documentId: d.id,
    name: d.originalName,
    terms: extractDefinedTerms(d.content || d.summary || ''),
    riskScore: d.riskScore || 0,
  }));

  const allTerms = termsByDoc.flatMap((d) => d.terms);
  const termFrequency = new Map<string, number>();
  for (const t of allTerms) termFrequency.set(t, (termFrequency.get(t) || 0) + 1);

  const inconsistencies = termsByDoc.flatMap((doc) =>
    doc.terms
      .filter((t) => (termFrequency.get(t) || 0) === 1)
      .slice(0, 6)
      .map((t) => `${doc.name}: unique or inconsistent term \"${t}\"`)
  );

  const avgRisk = docs.length ? Math.round(docs.reduce((sum, d) => sum + (d.riskScore || 0), 0) / docs.length) : 0;

  const report = {
    summary: `${docs.length} documents analyzed with cross-document defined term scan`,
    risks: {
      IP: Math.min(100, avgRisk + 8),
      employment: Math.min(100, avgRisk + 4),
      regulatory: Math.min(100, avgRisk + 10),
      financial: Math.min(100, avgRisk + 6),
    },
    inconsistencies: inconsistencies.slice(0, 20),
    definedTerms: Array.from(new Set(allTerms)).slice(0, 120),
  };

  await prisma.$transaction([
    prisma.dueDiligenceDocument.deleteMany({ where: { projectId } }),
    prisma.dueDiligenceDocument.createMany({
      data: docs.map((d) => ({
        projectId,
        documentId: d.id,
        status: 'ANALYZED',
        riskScore: d.riskScore || 0,
        analysis: JSON.stringify({ terms: extractDefinedTerms(d.content || d.summary || '') }),
      })),
    }),
    prisma.dueDiligenceProject.update({
      where: { id: projectId },
      data: {
        status: 'COMPLETE',
        reportData: JSON.stringify(report),
      },
    }),
  ]);

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DD_ANALYSIS_RUN',
    resourceType: 'due_diligence',
    resourceId: projectId,
    metadata: { documents: docs.length },
  });

  return NextResponse.json({ report });
}
