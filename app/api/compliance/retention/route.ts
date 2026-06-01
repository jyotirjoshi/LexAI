import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

// Retention periods by matter type (in years)
const RETENTION_MAP: Record<string, number> = {
  PERSONAL_INJURY: 6,
  CONTRACT: 6,
  COMMERCIAL: 6,
  PROPERTY: 12,
  CONVEYANCING: 12,
  CRIMINAL: 7,
  EMPLOYMENT: 6,
  FAMILY: 7,
  MATRIMONIAL: 7,
  IMMIGRATION: 10,
  TRUST: 12,
  ESTATE: 12,
  CORPORATE: 7,
  CIVIL: 7,
  DEFAULT: 6,
};

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 403 });

  const firm = await prisma.firm.findUnique({
    where: { id: user.firmId },
    select: { retentionPeriodYears: true },
  });
  const defaultRetentionYears = firm?.retentionPeriodYears ?? 6;

  const matters = await prisma.matter.findMany({
    where: { firmId: user.firmId },
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      createdAt: true,
      documents: {
        select: {
          id: true,
          originalName: true,
          createdAt: true,
        },
        take: 50,
      },
    },
  });

  const now = new Date();
  const alerts: Array<{
    documentId: string;
    documentName: string;
    matterTitle?: string | null;
    retentionYears: number;
    ageYears: number;
    yearsRemaining: number;
    action: string;
  }> = [];

  for (const matter of matters) {
    const retentionYears = RETENTION_MAP[matter.type] ?? defaultRetentionYears;

    for (const doc of matter.documents) {
      const docDate = doc.createdAt;
      const ageMs = now.getTime() - docDate.getTime();
      const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
      const yearsRemaining = retentionYears - ageYears;

      // Only flag documents approaching or past retention limit
      if (yearsRemaining <= 2) {
        alerts.push({
          documentId: doc.id,
          documentName: doc.originalName,
          matterTitle: matter.title,
          retentionYears,
          ageYears: Math.round(ageYears * 10) / 10,
          yearsRemaining: Math.round(yearsRemaining * 10) / 10,
          action: yearsRemaining <= 0 ? 'REVIEW_FOR_DELETION' : yearsRemaining <= 1 ? 'APPROACHING_RETENTION' : 'RETAIN',
        });
      }
    }
  }

  // Sort: overdue first, then approaching
  alerts.sort((a, b) => a.yearsRemaining - b.yearsRemaining);

  const closedMatters = matters.filter(m => m.status === 'CLOSED');

  return NextResponse.json({
    alerts,
    summary: {
      totalMatters: matters.length,
      closedMatters: closedMatters.length,
      retentionAlerts: alerts.filter(a => a.action === 'REVIEW_FOR_DELETION').length,
      standardRetentionMatters: matters.filter(m => !RETENTION_MAP[m.type]).length,
      defaultRetentionYears,
    },
  });
}