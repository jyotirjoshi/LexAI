/**
 * /api/workflows/[id]/run — Execute a workflow
 *
 * POST — instantiates a workflow template against a specific matter,
 * generating all associated deadlines and tasks.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { canManageWorkflows, canEditBilling } from '@/lib/permissions';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!canManageWorkflows(user)) {
    return NextResponse.json({ error: 'Forbidden — ATTORNEY+ required' }, { status: 403 });
  }

  const template = await prisma.workflowTemplate.findFirst({
    where: { id: params.id, firmId: user.firmId, isActive: true },
    include: { steps: true },
  });

  if (!template) {
    return NextResponse.json({ error: 'Active workflow template not found' }, { status: 404 });
  }

  const body = await req.json();
  const matterId = String(body.matterId || '').trim();

  if (!matterId) {
    return NextResponse.json({ error: 'matterId is required to run a workflow' }, { status: 400 });
  }

  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId: user.firmId },
    select: { id: true, firmId: true, assignedTo: true, type: true },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canEditBilling(user, matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (template.matterType && template.matterType !== matter.type) {
    return NextResponse.json({
      error: `Workflow requires matter type ${template.matterType}, but matter is ${matter.type}`,
    }, { status: 400 });
  }

  // Execute workflow in a transaction
  const now = new Date();
  
  const result = await prisma.$transaction(async (tx) => {
    // 1. Create instance log
    const instance = await tx.workflowInstance.create({
      data: {
        templateId: template.id,
        status: 'COMPLETED', // immediate execution for now
        context: JSON.stringify({ matterId, runBy: user.id }),
        completedAt: now,
      },
    });

    // 2. Increment template run count
    await tx.workflowTemplate.update({
      where: { id: template.id },
      data: { runCount: { increment: 1 } },
    });

    // 3. Generate deadlines/tasks from steps
    if (template.steps.length > 0) {
      const newDeadlines = template.steps.map((step) => {
        const dueDate = new Date(now.getTime() + step.daysFromStart * 24 * 60 * 60 * 1000);
        return {
          matterId,
          title: `[Workflow] ${step.title}`,
          description: step.description,
          dueDate,
          priority: step.taskType === 'CRITICAL' ? 'HIGH' : 'MEDIUM',
          status: 'PENDING',
        };
      });

      await tx.deadline.createMany({ data: newDeadlines });
    }

    return instance;
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'WORKFLOW_RUN',
    resourceType: 'WorkflowInstance',
    resourceId: result.id,
    after: { templateId: template.id, matterId },
  });

  return NextResponse.json({ success: true, instance: result }, { status: 201 });
}
