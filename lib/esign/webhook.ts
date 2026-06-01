import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { handleWebhookNotification } from '@/lib/esign/docusign';

export async function processDocusignWebhook(req: NextRequest) {
  try {
    const raw = await req.text().catch(() => '');
    const secret = process.env.DOCUSIGN_WEBHOOK_SECRET;

    if (secret) {
      const sigHeader = req.headers.get('x-docusign-signature-1') || req.headers.get('X-DocuSign-Signature-1');
      if (!sigHeader) return NextResponse.json({ error: 'missing signature' }, { status: 401 });

      const expected = crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('base64');
      if (expected !== sigHeader) return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
    }

    let parsed: any = null;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      parsed = raw;
    }

    const events = await handleWebhookNotification(parsed);

    for (const event of events) {
      const signatureRequest = await prisma.signatureRequest.findFirst({
        where: { envelopeId: event.envelopeId },
      });
      if (!signatureRequest) continue;

      const status = String(event.status || '').toUpperCase();
      const isComplete = status === 'COMPLETED' || status === 'SIGNED';
      const completedAt = event.completedAt ? new Date(event.completedAt) : isComplete ? new Date() : null;

      await prisma.signatureRequest.update({
        where: { id: signatureRequest.id },
        data: {
          status: isComplete ? 'SIGNED' : status || 'COMPLETED',
          completedAt,
        },
      });

      if (isComplete) {
        await prisma.document.update({
          where: { id: signatureRequest.documentId },
          data: { signatureStatus: 'SIGNED' },
        }).catch(() => null);
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}