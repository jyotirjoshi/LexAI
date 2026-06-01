import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { canAccessDocument } from '@/lib/permissions';

export const runtime = 'nodejs';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response('Unauthorized', { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return new Response('No firm', { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return new Response('Forbidden', { status: 403 });

  const document = await prisma.document.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      matterId: true,
      uploadedBy: true,
      matter: { select: { id: true, firmId: true, assignedTo: true } },
    },
  });

  if (!document) return new Response('Document not found', { status: 404 });
  if (!canAccessDocument(user, document)) return new Response('Forbidden', { status: 403 });

  const body = await req.json();
  const docName = String(body.docName || 'redline');
  const suggestions = Array.isArray(body.suggestions) ? body.suggestions : [];

  const rows = [
    new TableRow({
      children: [
        new TableCell({ children: [new Paragraph({ text: 'Type', heading: HeadingLevel.HEADING_3 })] }),
        new TableCell({ children: [new Paragraph({ text: 'Original (Red)', heading: HeadingLevel.HEADING_3 })] }),
        new TableCell({ children: [new Paragraph({ text: 'Suggested (Green)', heading: HeadingLevel.HEADING_3 })] }),
        new TableCell({ children: [new Paragraph({ text: 'Explanation', heading: HeadingLevel.HEADING_3 })] }),
      ],
    }),
    ...suggestions.map((s: Record<string, unknown>) =>
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(String(s.type || 'MODIFY'))] }),
          new TableCell({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: String(s.original || ''),
                    color: 'C00000',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: String(s.suggested || ''),
                    color: '006100',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({ children: [new Paragraph(String(s.explanation || ''))] }),
        ],
      })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({ text: 'Contract Redline Report', heading: HeadingLevel.TITLE }),
          new Paragraph({ text: `Document: ${docName}` }),
          new Paragraph({ text: `Generated: ${new Date().toISOString()}` }),
          new Paragraph({ text: '' }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${docName.replace(/\s+/g, '-').toLowerCase()}-redline.docx"`,
      'Content-Length': String(buffer.byteLength),
    },
  });
}
