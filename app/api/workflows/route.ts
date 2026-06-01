/**
 * /api/workflows — Workflow Templates
 *
 * GET  — list all workflow templates for the firm
 * POST — create a new workflow template with its steps
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { canManageWorkflows } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const templates = await prisma.workflowTemplate.findMany({
    where: { firmId: user.firmId },
    include: {
      steps: { orderBy: { daysFromStart: 'asc' } },
      _count: { select: { instances: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!canManageWorkflows(user)) {
    return NextResponse.json({ error: 'Forbidden — ATTORNEY+ required' }, { status: 403 });
  }

  const body = await req.json();
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim() || null;
  const trigger = String(body.trigger || 'MANUAL').trim().toUpperCase();
  const matterType = String(body.matterType || '').trim().toUpperCase() || null;
  const steps = Array.isArray(body.steps) ? body.steps : [];

  if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 });

  const template = await prisma.$transaction(async (tx) => {
    const tpl = await tx.workflowTemplate.create({
      data: {
        firmId: user.firmId!,
        name,
        description,
        trigger,
        matterType,
        isActive: true,
      },
    });

    if (steps.length > 0) {
      await tx.workflowStep.createMany({
        data: steps.map((s: any) => ({
          templateId: tpl.id,
          title: String(s.title || 'Untitled Step').trim(),
          description: s.description ? String(s.description).trim() : null,
          daysFromStart: Number(s.daysFromStart || 0),
          assignRole: String(s.assignRole || 'ATTORNEY').toUpperCase(),
          taskType: String(s.taskType || 'TODO').toUpperCase(),
        })),
      });
    }

    return tx.workflowTemplate.findUnique({
      where: { id: tpl.id },
      include: { steps: { orderBy: { daysFromStart: 'asc' } } },
    });
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'WORKFLOW_TEMPLATE_CREATE',
    resourceType: 'WorkflowTemplate',
    resourceId: template!.id,
    after: { name, trigger, stepsCount: steps.length },
  });

  return NextResponse.json({ template }, { status: 201 });
}
