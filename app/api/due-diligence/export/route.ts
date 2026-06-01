import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import PDFDocument from 'pdfkit';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

export const runtime = 'nodejs';

function addSectionTitle(doc: PDFKit.PDFDocument, title: string) {
  doc.moveDown(0.8);
  doc.font('Helvetica-Bold').fontSize(13).text(title);
  doc.moveDown(0.3);
}

function addKeyValue(doc: PDFKit.PDFDocument, label: string, value: string) {
  doc.font('Helvetica-Bold').fontSize(10).text(`${label}: `, { continued: true });
  doc.font('Helvetica').fontSize(10).text(value);
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response('Unauthorized', { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return new Response('No firm', { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return new Response('Forbidden', { status: 403 });

  const projectId = req.nextUrl.searchParams.get('projectId');
  if (!projectId) return new Response('projectId is required', { status: 400 });

  const project = await prisma.dueDiligenceProject.findFirst({
    where: { id: projectId, firmId: user.firmId },
    include: { documents: true },
  });

  if (!project) return new Response('Project not found', { status: 404 });

  const report = project.reportData ? JSON.parse(project.reportData) as Record<string, unknown> : {};
  const risks = (report.risks || {}) as Record<string, number>;
  const inconsistencies = Array.isArray(report.inconsistencies) ? report.inconsistencies as string[] : [];
  const definedTerms = Array.isArray(report.definedTerms) ? report.definedTerms as string[] : [];

  const pdf = new PDFDocument({ size: 'A4', margin: 48 });
  const chunks: Buffer[] = [];

  pdf.on('data', (chunk) => chunks.push(Buffer.from(chunk)));

  const endPromise = new Promise<Buffer>((resolve, reject) => {
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);
  });

  pdf.font('Helvetica-Bold').fontSize(20).text('Due Diligence Report');
  pdf.moveDown(0.5);
  addKeyValue(pdf, 'Project', project.name);
  addKeyValue(pdf, 'Deal Type', project.dealType);
  addKeyValue(pdf, 'Status', project.status);
  addKeyValue(pdf, 'Generated', new Date().toISOString());
  addKeyValue(pdf, 'Documents Reviewed', String(project.documents.length));

  addSectionTitle(pdf, 'Executive Summary');
  pdf.font('Helvetica').fontSize(11).text(String(report.summary || 'No summary available.'));

  addSectionTitle(pdf, 'Risk Scores By Category');
  for (const [category, score] of Object.entries(risks)) {
    const numeric = Number(score || 0);
    const barUnits = Math.max(0, Math.min(20, Math.round(numeric / 5)));
    const bar = `${'#'.repeat(barUnits)}${'-'.repeat(20 - barUnits)}`;
    addKeyValue(pdf, category.toUpperCase(), `${numeric}/100  [${bar}]`);
  }

  addSectionTitle(pdf, 'Cross-Document Inconsistencies');
  if (inconsistencies.length === 0) {
    pdf.font('Helvetica').fontSize(10).text('No inconsistencies detected.');
  } else {
    inconsistencies.slice(0, 60).forEach((item, index) => {
      pdf.font('Helvetica').fontSize(10).text(`${index + 1}. ${item}`);
    });
  }

  addSectionTitle(pdf, 'Defined Terms');
  if (definedTerms.length === 0) {
    pdf.font('Helvetica').fontSize(10).text('No defined terms extracted.');
  } else {
    pdf.font('Helvetica').fontSize(10).text(definedTerms.slice(0, 180).join(', '));
  }

  pdf.end();
  const buffer = await endPromise;

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DD_REPORT_EXPORT_PDF',
    resourceType: 'due_diligence',
    resourceId: projectId,
    metadata: { bytes: buffer.byteLength },
  });

  const fileName = `${project.name.replace(/\s+/g, '-').toLowerCase()}-report.pdf`;
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Length': String(buffer.byteLength),
    },
  });
}
