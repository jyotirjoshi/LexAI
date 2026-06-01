import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const workflow = await prisma.workflowTemplate.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: { steps: { orderBy: { daysFromStart: 'asc' } } },
  });

  if (!workflow) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ workflow });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const steps = Array.isArray(body.steps) ? body.steps : [];

  const workflow = await prisma.workflowTemplate.findFirst({
    where: { id: params.id, firmId: user.firmId },
  });

  if (!workflow) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const updated = await prisma.$transaction(async (transaction) => {
    const template = await transaction.workflowTemplate.update({
      where: { id: workflow.id },
      data: {
        name: String(body.name || workflow.name).trim(),
        trigger: String(body.trigger || workflow.trigger).trim(),
        matterType: String(body.matterType || '').trim() || null,
        description: String(body.description || '').trim() || null,
        conditions: JSON.stringify(Array.isArray(body.conditions) ? body.conditions : JSON.parse(workflow.conditions || '[]')),
        actions: JSON.stringify(Array.isArray(body.actions) ? body.actions : JSON.parse(workflow.actions || '[]')),
        isActive: Boolean(body.isActive ?? workflow.isActive),
      },
    });

    await transaction.workflowStep.deleteMany({ where: { templateId: template.id } });
    if (steps.length > 0) {
      await transaction.workflowStep.createMany({
        data: steps.map((step: Record<string, unknown>) => ({
          templateId: template.id,
          title: String(step.title || '').trim(),
          description: String(step.description || '').trim() || null,
          daysFromStart: Number(step.daysFromStart || 0),
          assignRole: String(step.assignRole || 'ATTORNEY').trim() || 'ATTORNEY',
          taskType: String(step.taskType || 'deadline').trim() || 'deadline',
          dependsOnStep: String(step.dependsOnStep || '').trim() || null,
        })),
      });
    }

    return transaction.workflowTemplate.findUniqueOrThrow({
      where: { id: template.id },
      include: { steps: { orderBy: { daysFromStart: 'asc' } } },
    });
  });

  return NextResponse.json({ workflow: updated });
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const workflow = await prisma.workflowTemplate.findFirst({
    where: { id: params.id, firmId: user.firmId },
  });

  if (!workflow) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.workflowTemplate.delete({ where: { id: workflow.id } });
  return NextResponse.json({ ok: true });
}