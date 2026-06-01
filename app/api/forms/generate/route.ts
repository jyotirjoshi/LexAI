import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

const FORM_METADATA: Record<string, { name: string; jurisdiction: string; fieldMap: Record<string, string> }> = {
  'N1': {
    name: 'N1 Claim Form',
    jurisdiction: 'England & Wales',
    fieldMap: {
      claimantName: 'clientName',
      claimDetails: 'description',
      courtName: 'jurisdiction',
    },
  },
  'N244': {
    name: 'N244 Application Notice',
    jurisdiction: 'England & Wales',
    fieldMap: {
      applicantName: 'clientName',
      orderSought: 'description',
    },
  },
  'ET1': {
    name: 'ET1 Employment Tribunal Claim',
    jurisdiction: 'England & Wales',
    fieldMap: {
      claimantName: 'clientName',
      claimDetails: 'description',
      respondentAddress: 'jurisdiction',
    },
  },
  'N16A': {
    name: 'N16A Injunction Application',
    jurisdiction: 'England & Wales',
    fieldMap: {
      applicantName: 'clientName',
      groundsForInjunction: 'description',
    },
  },
  'D8': {
    name: 'D8 Divorce Application',
    jurisdiction: 'England & Wales',
    fieldMap: {
      petitionerName: 'clientName',
    },
  },
  'SC1': {
    name: 'Form 1 Initial Writ',
    jurisdiction: 'Scotland',
    fieldMap: {
      pursuerName: 'clientName',
      condescendence: 'description',
      sheriffdom: 'jurisdiction',
    },
  },
  'AO-JS44': {
    name: 'JS44 Civil Cover Sheet',
    jurisdiction: 'United States (Federal)',
    fieldMap: {
      plaintiff: 'clientName',
      natureOfSuit: 'description',
      jurisdiction: 'jurisdiction',
    },
  },
  'AO-440': {
    name: 'AO440 Summons',
    jurisdiction: 'United States (Federal)',
    fieldMap: {
      plaintiffName: 'clientName',
      caseDescription: 'description',
    },
  },
  'ECSC': {
    name: 'European Small Claims Procedure',
    jurisdiction: 'European Union',
    fieldMap: {
      claimantName: 'clientName',
      subjectMatter: 'description',
      memberState: 'jurisdiction',
    },
  },
};

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { formId, matterId } = body;

  if (!formId || !matterId) {
    return NextResponse.json({ error: 'formId and matterId are required' }, { status: 400 });
  }

  const formMeta = FORM_METADATA[formId];
  if (!formMeta) return NextResponse.json({ error: 'Unknown form ID' }, { status: 404 });

  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId: user.firmId },
    include: { client: { select: { name: true, email: true, phone: true, company: true } } },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  // Map matter data to form fields
  const matterData: Record<string, string> = {
    clientName: matter.clientName,
    description: matter.description || '',
    jurisdiction: matter.jurisdiction || '',
    type: matter.type,
    title: matter.title,
    status: matter.status,
    clientEmail: matter.client?.email || '',
    clientPhone: matter.client?.phone || '',
    clientCompany: matter.client?.company || '',
    date: new Date().toLocaleDateString('en-GB'),
  };

  const filledFields: Record<string, string> = {};
  for (const [fieldName, matterField] of Object.entries(formMeta.fieldMap)) {
    filledFields[fieldName] = matterData[matterField] || '';
  }

  // Generate actual PDF using pdf-lib
  const { PDFDocument, rgb } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 size
  const { width, height } = page.getSize();
  
  page.drawText(`FORM: ${formMeta.name}`, { x: 50, y: height - 50, size: 20, color: rgb(0, 0, 0) });
  page.drawText(`JURISDICTION: ${formMeta.jurisdiction}`, { x: 50, y: height - 80, size: 14, color: rgb(0.3, 0.3, 0.3) });
  page.drawText(`GENERATED: ${new Date().toLocaleString('en-GB')}`, { x: 50, y: height - 100, size: 12, color: rgb(0.5, 0.5, 0.5) });
  page.drawText(`MATTER: ${matter.title}`, { x: 50, y: height - 120, size: 12, color: rgb(0, 0, 0) });
  
  page.drawLine({ start: { x: 50, y: height - 135 }, end: { x: width - 50, y: height - 135 }, thickness: 1, color: rgb(0, 0, 0) });

  let yOffset = height - 170;
  page.drawText('PRE-FILLED FIELDS:', { x: 50, y: yOffset, size: 14, color: rgb(0, 0, 0) });
  yOffset -= 25;
  
  for (const [k, v] of Object.entries(filledFields)) {
    page.drawText(`${k}: ${v || '(not provided)'}`, { x: 70, y: yOffset, size: 12, color: rgb(0, 0, 0) });
    yOffset -= 20;
  }
  
  yOffset -= 20;
  page.drawText('MATTER CONTEXT:', { x: 50, y: yOffset, size: 14, color: rgb(0, 0, 0) });
  yOffset -= 25;
  
  page.drawText(`Client: ${matter.clientName}`, { x: 70, y: yOffset, size: 12, color: rgb(0, 0, 0) });
  yOffset -= 20;
  page.drawText(`Type: ${matter.type}`, { x: 70, y: yOffset, size: 12, color: rgb(0, 0, 0) });
  yOffset -= 20;
  page.drawText(`Jurisdiction: ${matter.jurisdiction || 'Not specified'}`, { x: 70, y: yOffset, size: 12, color: rgb(0, 0, 0) });
  yOffset -= 20;
  
  if (matter.description) {
    const descText = matter.description.length > 80 ? matter.description.slice(0, 80) + '...' : matter.description;
    page.drawText(`Description: ${descText}`, { x: 70, y: yOffset, size: 12, color: rgb(0, 0, 0) });
    yOffset -= 20;
  }

  yOffset -= 40;
  page.drawText('IMPORTANT: This form preview is generated by LexAI for reference only.', { x: 50, y: yOffset, size: 10, color: rgb(0.8, 0.1, 0.1) });
  yOffset -= 15;
  page.drawText('Verify all fields against official court requirements before filing.', { x: 50, y: yOffset, size: 10, color: rgb(0.8, 0.1, 0.1) });

  const pdfBytes = await pdfDoc.saveAsBase64();

  return NextResponse.json({
    formId,
    formName: formMeta.name,
    jurisdiction: formMeta.jurisdiction,
    filledFields,
    content: `Form "${formMeta.name}" generated with ${Object.keys(filledFields).length} pre-filled fields from matter: ${matter.title}`,
    base64Pdf: pdfBytes,
  });
}
