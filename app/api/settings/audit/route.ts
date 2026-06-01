import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }

  if (!hasRole(user.role, 'ADMIN')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const format = req.nextUrl.searchParams.get('format');
  const logs = await prisma.auditLog.findMany({
    where: { firmId: user.firmId },
    orderBy: { createdAt: 'desc' },
    take: 1000,
  });

  if (format === 'csv') {
    const header = 'createdAt,action,resourceType,resourceId,userId,ipAddress,metadata';
    const rows = logs.map((l) => {
      const safe = [
        l.createdAt.toISOString(),
        l.action,
        l.resourceType,
        l.resourceId || '',
        l.userId || '',
        l.ipAddress || '',
        (l.metadata || '').replace(/"/g, '""'),
      ];
      return `"${safe.join('","')}"`;
    });

    return new Response([header, ...rows].join('\n'), {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename="audit-logs.csv"',
      },
    });
  }

  return NextResponse.json({ logs });
}
