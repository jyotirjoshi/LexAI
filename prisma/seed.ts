import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding LexAI database with comprehensive demo data...\n');

  // ============ FIRM & USERS ============
  const firm = await prisma.firm.upsert({
    where: { id: 'demo-firm-001' },
    update: {},
    create: {
      id: 'demo-firm-001',
      name: 'Harrison & Associates LLP',
      address: '1200 Legal Ave, Suite 800, New York, NY 10001',
      voiceProfile: JSON.stringify({
        tone: 'formal',
        style: 'precise',
        jurisdiction: 'New York',
        specialties: ['Corporate Law', 'Litigation', 'M&A'],
      }),
    },
  });
  console.log('✓ Firm:', firm.name);

  // Hash password once
  const hashedPassword = await bcrypt.hash('Demo@1234', 10);

  // CREATE USERS
  const adminUser = await prisma.user.upsert({
    where: { email: 'demo@lexai.com' },
    update: {},
    create: {
      email: 'demo@lexai.com',
      name: 'Alexandra Harrison',
      password: hashedPassword,
      role: 'ADMIN',
      firmId: firm.id,
    },
  });
  console.log('✓ Admin User:', adminUser.email, '(Password: Demo@1234)');

  const attorney = await prisma.user.upsert({
    where: { email: 'james.mitchell@lexai.com' },
    update: {},
    create: {
      email: 'james.mitchell@lexai.com',
      name: 'James Mitchell',
      password: hashedPassword,
      role: 'ATTORNEY',
      firmId: firm.id,
    },
  });
  console.log('✓ Attorney:', attorney.email);

  const paralegal = await prisma.user.upsert({
    where: { email: 'sarah.johnson@lexai.com' },
    update: {},
    create: {
      email: 'sarah.johnson@lexai.com',
      name: 'Sarah Johnson',
      password: hashedPassword,
      role: 'PARALEGAL',
      firmId: firm.id,
    },
  });
  console.log('✓ Paralegal:', paralegal.email);

  // ============ CLIENTS ============
  const clients = await Promise.all([
    prisma.client.upsert({
      where: { id: 'client-001' },
      update: {},
      create: {
        id: 'client-001',
        name: 'TechCorp Global Inc.',
        email: 'contact@techcorp.com',
        phone: '(212) 555-0100',
        company: 'TechCorp Global',
        type: 'CORPORATE',
        status: 'ACTIVE',
        firmId: firm.id,
      },
    }),
    prisma.client.upsert({
      where: { id: 'client-002' },
      update: {},
      create: {
        id: 'client-002',
        name: 'Riverside Property Holdings',
        email: 'info@riversideprop.com',
        phone: '(212) 555-0101',
        company: 'Riverside Property Holdings LLC',
        type: 'CORPORATE',
        status: 'ACTIVE',
        firmId: firm.id,
      },
    }),
    prisma.client.upsert({
      where: { id: 'client-003' },
      update: {},
      create: {
        id: 'client-003',
        name: 'NovaPharma Solutions',
        email: 'legal@novapharma.com',
        phone: '(415) 555-0102',
        company: 'NovaPharma Solutions',
        type: 'CORPORATE',
        status: 'ACTIVE',
        firmId: firm.id,
      },
    }),
  ]);
  console.log(`✓ Created ${clients.length} clients`);

  // ============ MATTERS ============
  const matters = await Promise.all([
    prisma.matter.upsert({
      where: { id: 'matter-001' },
      update: {},
      create: {
        id: 'matter-001',
        title: 'TechCorp Acquisition of DataVault Inc.',
        type: 'MERGERS_ACQUISITIONS',
        status: 'ACTIVE',
        clientName: 'TechCorp Global',
        clientId: clients[0].id,
        jurisdiction: 'Delaware',
        description:
          'Representing TechCorp Global in $45M acquisition of DataVault Inc. Due diligence, APA drafting, and regulatory compliance.',
        firmId: firm.id,
        assignedTo: adminUser.id,
        healthScore: 85,
      },
    }),
    prisma.matter.upsert({
      where: { id: 'matter-002' },
      update: {},
      create: {
        id: 'matter-002',
        title: 'Riverside Property v. City of Maplewood',
        type: 'LITIGATION',
        status: 'ACTIVE',
        clientName: 'Riverside Property Holdings LLC',
        clientId: clients[1].id,
        jurisdiction: 'New York',
        description: 'Eminent domain dispute for 12-acre commercial parcel. In discovery phase.',
        firmId: firm.id,
        assignedTo: adminUser.id,
        healthScore: 72,
      },
    }),
    prisma.matter.upsert({
      where: { id: 'matter-003' },
      update: {},
      create: {
        id: 'matter-003',
        title: 'NovaPharma Executive Employment Agreements',
        type: 'EMPLOYMENT',
        status: 'OPEN',
        clientName: 'NovaPharma Solutions',
        clientId: clients[2].id,
        jurisdiction: 'California',
        description:
          'Review and negotiation of three C-suite employment agreements. Focus on non-competes and IP assignments.',
        firmId: firm.id,
        assignedTo: attorney.id,
        healthScore: 88,
      },
    }),
    prisma.matter.upsert({
      where: { id: 'matter-004' },
      update: {},
      create: {
        id: 'matter-004',
        title: 'DataVault Enterprise License Dispute',
        type: 'CONTRACT_DISPUTE',
        status: 'OPEN',
        clientName: 'DataVault Inc.',
        jurisdiction: 'Delaware',
        description: 'Dispute with enterprise customer over software license terms and limitations of liability.',
        firmId: firm.id,
        assignedTo: attorney.id,
        healthScore: 65,
      },
    }),
    prisma.matter.upsert({
      where: { id: 'matter-005' },
      update: {},
      create: {
        id: 'matter-005',
        title: 'Compliance Audit - GDPR & Data Protection',
        type: 'CORPORATE',
        status: 'IN_PROGRESS',
        clientName: 'CloudTech Solutions',
        jurisdiction: 'New York',
        description: 'Full compliance audit for GDPR, CCPA, and data protection regulations.',
        firmId: firm.id,
        assignedTo: paralegal.id,
        healthScore: 92,
      },
    }),
  ]);
  console.log(`✓ Created ${matters.length} matters`);

  // ============ DOCUMENTS ============
  const now = new Date();
  const documents = await Promise.all([
    prisma.document.upsert({
      where: { id: 'doc-001' },
      update: {},
      create: {
        id: 'doc-001',
        filename: 'datavault-nda.pdf',
        originalName: 'DataVault Non-Disclosure Agreement.pdf',
        mimeType: 'application/pdf',
        size: 125000,
        summary:
          'Non-Disclosure Agreement between TechCorp and DataVault covering confidential information protection, 3-year term, worldwide scope.',
        riskScore: 35,
        riskFactors: JSON.stringify(['Standard terms', 'Market-rate liability cap', 'Reasonable return clause']),
        parties: JSON.stringify(['TechCorp Global', 'DataVault Inc.']),
        keyTerms: JSON.stringify(['Confidentiality: 3 years', 'Liability: Limited', 'Jurisdiction: Delaware']),
        matterId: matters[0].id,
        uploadedBy: adminUser.id,
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.document.upsert({
      where: { id: 'doc-002' },
      update: {},
      create: {
        id: 'doc-002',
        filename: 'datavault-asset-purchase-draft.pdf',
        originalName: 'Asset Purchase Agreement - DRAFT.pdf',
        mimeType: 'application/pdf',
        size: 245000,
        summary:
          'Draft Asset Purchase Agreement for $45M acquisition. Includes representations, warranties, indemnification, and closing conditions.',
        riskScore: 58,
        riskFactors: JSON.stringify([
          'Broad indemnification period',
          'Liability cap at 10% purchase price',
          'Tight closing timeline',
        ]),
        parties: JSON.stringify(['TechCorp Global', 'DataVault Inc.', 'Sellers']),
        keyTerms: JSON.stringify(['Purchase Price: $45M', 'Indemnification: 18 months', 'Closing: 60 days']),
        matterId: matters[0].id,
        uploadedBy: adminUser.id,
        createdAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.document.upsert({
      where: { id: 'doc-003' },
      update: {},
      create: {
        id: 'doc-003',
        filename: 'riverside-complaint.pdf',
        originalName: 'Eminent Domain Complaint - City of Maplewood.pdf',
        mimeType: 'application/pdf',
        size: 89000,
        summary: 'Complaint filed by City of Maplewood for eminent domain taking. Seeks 12 acres for public use.',
        riskScore: 72,
        riskFactors: JSON.stringify(['Aggressive valuation', 'Condemnation is final', 'Limited appeal rights']),
        parties: JSON.stringify(['City of Maplewood', 'Riverside Property Holdings']),
        keyTerms: JSON.stringify(['Property: 12 acres', 'Proposed Use: Public Park', 'Jurisdiction: New York']),
        matterId: matters[1].id,
        uploadedBy: adminUser.id,
        createdAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.document.upsert({
      where: { id: 'doc-004' },
      update: {},
      create: {
        id: 'doc-004',
        filename: 'novapharma-ceo-employment-agreement.docx',
        originalName: 'CEO Employment Agreement - NovaPharma.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 45000,
        summary:
          'CEO employment agreement for NovaPharma. Includes $500K base salary, $250K signing bonus, 5,000 RSUs with 4-year vesting.',
        riskScore: 45,
        riskFactors: JSON.stringify([
          '12-month non-compete',
          'Worldwide scope',
          'Broad IP assignment',
          'Severance tied to performance',
        ]),
        parties: JSON.stringify(['NovaPharma Solutions', 'Sarah Williams (new CEO)']),
        keyTerms: JSON.stringify(['Salary: $500K', 'Equity: 5,000 RSUs', 'Non-Compete: 12 months worldwide']),
        matterId: matters[2].id,
        uploadedBy: attorney.id,
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);
  console.log(`✓ Created ${documents.length} documents with AI analysis`);

  // ============ DEADLINES ============
  const deadlines = await Promise.all([
    prisma.deadline.upsert({
      where: { id: 'deadline-001' },
      update: {},
      create: {
        id: 'deadline-001',
        title: 'File Answer to Eminent Domain Complaint',
        description: 'Must file answer to Maplewood complaint per court deadline.',
        dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        status: 'PENDING',
        priority: 'HIGH',
        matterId: matters[1].id,
        dependsOn: '[]',
        reminders: JSON.stringify([{ days: 1, sent: false }]),
      },
    }),
    prisma.deadline.upsert({
      where: { id: 'deadline-002' },
      update: {},
      create: {
        id: 'deadline-002',
        title: 'Complete Due Diligence Review',
        description: 'Finish review of all DataVault documents for acquisition.',
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        matterId: matters[0].id,
        dependsOn: '[]',
        reminders: JSON.stringify([{ days: 2, sent: false }]),
      },
    }),
    prisma.deadline.upsert({
      where: { id: 'deadline-003' },
      update: {},
      create: {
        id: 'deadline-003',
        title: 'Finalize Asset Purchase Agreement',
        description: 'Complete negotiated APA for TechCorp acquisition.',
        dueDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000),
        status: 'PENDING',
        priority: 'HIGH',
        matterId: matters[0].id,
        dependsOn: '["deadline-002"]',
        reminders: JSON.stringify([{ days: 3, sent: false }]),
      },
    }),
    prisma.deadline.upsert({
      where: { id: 'deadline-004' },
      update: {},
      create: {
        id: 'deadline-004',
        title: 'Respond to Discovery Requests',
        description: 'First set of discovery responses for Maplewood case.',
        dueDate: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000),
        status: 'PENDING',
        priority: 'MEDIUM',
        matterId: matters[1].id,
        dependsOn: '["deadline-001"]',
        reminders: JSON.stringify([{ days: 2, sent: false }]),
      },
    }),
    prisma.deadline.upsert({
      where: { id: 'deadline-005' },
      update: {},
      create: {
        id: 'deadline-005',
        title: 'Review & Negotiate Employment Agreements',
        description: 'Complete review and markup of three exec agreements.',
        dueDate: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
        status: 'PENDING',
        priority: 'MEDIUM',
        matterId: matters[2].id,
        dependsOn: '[]',
        reminders: JSON.stringify([{ days: 1, sent: false }]),
      },
    }),
  ]);
  console.log(`✓ Created ${deadlines.length} deadlines`);

  // ============ TIME ENTRIES ============
  const timeEntries = await Promise.all([
    prisma.timeEntry.create({
      data: {
        description: 'Reviewed financial statements and IP portfolio',
        hours: 3.5,
        billableHours: 3.5,
        rate: 450,
        narrative:
          'Comprehensive analysis of target company financial statements, intellectual property portfolio, and pending litigation matters in connection with proposed acquisition.',
        matterId: matters[0].id,
        userId: adminUser.id,
        date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
        billable: true,
        billed: false,
      },
    }),
    prisma.timeEntry.create({
      data: {
        description: 'Client call - acquisition timeline',
        hours: 1.0,
        billableHours: 1.0,
        rate: 450,
        narrative:
          'Conference call with TechCorp executive team regarding acquisition timeline, board approval requirements, and antitrust notification obligations.',
        matterId: matters[0].id,
        userId: adminUser.id,
        date: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
        billable: true,
        billed: false,
      },
    }),
    prisma.timeEntry.create({
      data: {
        description: 'Drafted motion to compel',
        hours: 4.0,
        billableHours: 4.0,
        rate: 450,
        narrative:
          'Prepared motion to compel defendant to produce documents responsive to first set of document requests; researched applicable case law on discovery obligations in eminent domain proceedings.',
        matterId: matters[1].id,
        userId: adminUser.id,
        date: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
        billable: true,
        billed: true,
      },
    }),
    prisma.timeEntry.create({
      data: {
        description: 'Initial review of employment agreements',
        hours: 2.5,
        billableHours: 2.5,
        rate: 350,
        narrative:
          'Initial review of three executive employment agreements for senior hires; identified key issues with non-compete scope, IP assignment provisions, and severance triggers.',
        matterId: matters[2].id,
        userId: attorney.id,
        date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
        billable: true,
        billed: false,
      },
    }),
    prisma.timeEntry.create({
      data: {
        description: 'GDPR compliance research',
        hours: 3.0,
        billableHours: 3.0,
        rate: 350,
        narrative:
          'Detailed research on GDPR requirements for SaaS businesses, including data processing agreements, privacy policies, and user consent mechanisms.',
        matterId: matters[4].id,
        userId: paralegal.id,
        date: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
        billable: true,
        billed: false,
      },
    }),
  ]);
  console.log(`✓ Created ${timeEntries.length} time entries`);

  // ============ DRAFTS ============
  const drafts = await Promise.all([
    prisma.draft.create({
      data: {
        title: 'Asset Purchase Agreement - TechCorp/DataVault',
        type: 'ASSET_PURCHASE_AGREEMENT',
        content: `ARTICLE I. DEFINITIONS

1.1 "Assets" means all assets of the Company...

ARTICLE II. PURCHASE AND SALE

2.1 Purchase. Subject to the terms and conditions hereof, Buyer agrees to purchase, and Seller agrees to sell, the Assets...`,
        matterId: matters[0].id,
        userId: adminUser.id,
      },
    }),
    prisma.draft.create({
      data: {
        title: 'Demand Letter - Riverside Property Damages',
        type: 'DEMAND_LETTER',
        content: `[Date]

VIA CERTIFIED MAIL

City of Maplewood
Legal Department
Maplewood, NY 10001

Re: Demand for Just Compensation - Eminent Domain Taking
    Property at [Address], Maplewood, NY

Dear Sir/Madam:

Our client, Riverside Property Holdings LLC, is the owner of the referenced property...`,
        matterId: matters[1].id,
        userId: adminUser.id,
      },
    }),
    prisma.draft.create({
      data: {
        title: 'CEO Employment Agreement - NovaPharma',
        type: 'EMPLOYMENT_AGREEMENT',
        content: `EMPLOYMENT AGREEMENT

This Employment Agreement ("Agreement") is entered into as of [Date] by and between NovaPharma Solutions ("Company") and Sarah Williams ("Employee").

1. POSITION AND COMPENSATION
1.1 Position. Employee shall serve as Chief Executive Officer...
1.2 Base Salary. $500,000 annually
1.3 Signing Bonus. $250,000...`,
        matterId: matters[2].id,
        userId: attorney.id,
      },
    }),
  ]);
  console.log(`✓ Created ${drafts.length} drafts`);

  // ============ CLAUSES ============
  const clauses = await Promise.all([
    prisma.clause.create({
      data: {
        title: 'Indemnification - Seller',
        type: 'INDEMNIFICATION',
        content: `The Seller shall indemnify, defend, and hold harmless the Buyer from any claims arising from breach of representations or warranties...`,
        tags: JSON.stringify(['M&A', 'Acquisition', 'Standard']),
        jurisdiction: 'Delaware',
        firmId: firm.id,
        createdBy: adminUser.id,
        isStandard: true,
      },
    }),
    prisma.clause.create({
      data: {
        title: 'Non-Compete - 12 Month, Worldwide',
        type: 'NON_COMPETE',
        content: `For a period of twelve (12) months following termination of employment, Employee agrees not to (a) engage in any business that competes with Company, (b) solicit any employees...`,
        tags: JSON.stringify(['Employment', 'Restrictive Covenant']),
        jurisdiction: 'New York',
        firmId: firm.id,
        createdBy: attorney.id,
        isStandard: true,
      },
    }),
    prisma.clause.create({
      data: {
        title: 'Limitation of Liability - SaaS',
        type: 'LIMITATION_OF_LIABILITY',
        content: `Except for breaches of confidentiality or indemnification obligations, neither party's total liability shall exceed the total fees paid in the preceding 12 months...`,
        tags: JSON.stringify(['SaaS', 'Tech', 'Risk Mitigation']),
        jurisdiction: 'California',
        firmId: firm.id,
        createdBy: paralegal.id,
        isStandard: true,
      },
    }),
    prisma.clause.create({
      data: {
        title: 'Governing Law - New York',
        type: 'GOVERNING_LAW',
        content: `This Agreement shall be governed by and construed in accordance with the laws of the State of New York, without regard to conflicts of law principles.`,
        tags: JSON.stringify(['Jurisdiction', 'NY']),
        jurisdiction: 'New York',
        firmId: firm.id,
        createdBy: adminUser.id,
        isStandard: true,
      },
    }),
  ]);
  console.log(`✓ Created ${clauses.length} standard clauses`);

  // ============ RESEARCH QUERIES ============
  const researchQueries = await Promise.all([
    prisma.researchQuery.create({
      data: {
        question: 'What are the requirements for enforcing a non-compete agreement in New York?',
        answer:
          'New York courts enforce non-compete agreements if they are reasonable in scope, duration, and geographic area. Key factors: (1) protection of legitimate business interests, (2) reasonableness in geographic and time scope, (3) not unduly harmful to employee. Recent trend: less favorable to employers, especially with at-will termination.',
        citations: JSON.stringify([
          {
            case: 'EarthWeb, Inc. v. Schlack',
            citation: '71 F. Supp. 2d 299 (S.D.N.Y. 1999)',
            relevance: 'Foundational case on enforceability of non-competes in NY',
          },
        ]),
        jurisdiction: 'New York',
        userId: adminUser.id,
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      },
    }),
    prisma.researchQuery.create({
      data: {
        question:
          'What are the statutes of limitations for breach of contract disputes in federal court and what state law applies?',
        answer:
          'Federal courts apply the statute of limitations of the state in which they sit. Generally: 4 years for written contracts in most states, 3-6 years for oral contracts. The statute begins running from the date of breach, not discovery of breach, unless fraud or concealment applies.',
        citations: JSON.stringify([
          {
            case: 'Goodman v. Praxair, Inc.',
            citation: '494 F.3d 458 (4th Cir. 2007)',
            relevance: 'Federal courts apply state statute of limitations',
          },
        ]),
        jurisdiction: 'Federal',
        userId: attorney.id,
        createdAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);
  console.log(`✓ Created ${researchQueries.length} research queries`);

  // ============ INVOICES ============
  const invoices = await Promise.all([
    prisma.invoice.upsert({
      where: { invoiceNo: 'INV-2024-001' },
      update: {},
      create: {
        invoiceNo: 'INV-2024-001',
        matterId: matters[0].id,
        clientName: 'TechCorp Global',
        amount: 4500,
        tax: 450,
        status: 'SENT',
        dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        firmId: firm.id,
      },
    }),
    prisma.invoice.upsert({
      where: { invoiceNo: 'INV-2024-002' },
      update: {},
      create: {
        invoiceNo: 'INV-2024-002',
        matterId: matters[1].id,
        clientName: 'Riverside Property Holdings',
        amount: 1800,
        tax: 180,
        status: 'PAID',
        paidDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
        dueDate: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
        firmId: firm.id,
      },
    }),
  ]);
  console.log(`✓ Created ${invoices.length} invoices`);

  // ============ INTAKES ============
  const intakes = await Promise.all([
    prisma.intake.create({
      data: {
        firstName: 'Michael',
        lastName: 'Chen',
        email: 'mchen@innovatetech.com',
        phone: '(415) 555-1234',
        matterType: 'CORPORATE',
        description: 'Software company seeking guidance on GDPR compliance and data privacy.',
        urgency: 'HIGH',
        status: 'QUALIFIED',
        firmId: firm.id,
        aiScore: 92,
        aiNotes: 'Strong fit - tech company, high revenue potential, clear scope.',
      },
    }),
    prisma.intake.create({
      data: {
        firstName: 'Jennifer',
        lastName: 'Rodriguez',
        email: 'j.rodriguez@construx.com',
        phone: '(201) 555-5678',
        matterType: 'CONTRACT_DISPUTE',
        description: 'Construction company dispute with subcontractor over payment terms.',
        urgency: 'MEDIUM',
        status: 'NEW',
        firmId: firm.id,
        aiScore: 75,
        aiNotes: 'Moderate potential. Requires investigation of contract terms.',
      },
    }),
    prisma.intake.create({
      data: {
        firstName: 'David',
        lastName: 'Patel',
        email: 'd.patel@medtech.io',
        phone: '(650) 555-9999',
        matterType: 'INTELLECTUAL_PROPERTY',
        description: 'Medical device startup needs IP protection strategy and patent filing assistance.',
        urgency: 'LOW',
        status: 'NEW',
        firmId: firm.id,
        aiScore: 88,
        aiNotes: 'Good fit but timeline flexible. Medium revenue potential.',
      },
    }),
  ]);
  console.log(`✓ Created ${intakes.length} intakes`);

  // ============ AUDIT LOGS ============
  const auditLogs = await Promise.all([
    prisma.auditLog.create({
      data: {
        firmId: firm.id,
        userId: adminUser.id,
        action: 'DOCUMENT_UPLOADED',
        resourceType: 'Document',
        resourceId: documents[0].id,
        metadata: JSON.stringify({ filename: 'datavault-nda.pdf', size: 125000 }),
        ipAddress: '192.168.1.100',
      },
    }),
    prisma.auditLog.create({
      data: {
        firmId: firm.id,
        userId: adminUser.id,
        action: 'MATTER_CREATED',
        resourceType: 'Matter',
        resourceId: matters[0].id,
        metadata: JSON.stringify({ title: 'TechCorp Acquisition', amount: 45000000 }),
        ipAddress: '192.168.1.100',
      },
    }),
    prisma.auditLog.create({
      data: {
        firmId: firm.id,
        userId: attorney.id,
        action: 'TIME_ENTRY_LOGGED',
        resourceType: 'TimeEntry',
        resourceId: timeEntries[3].id,
        metadata: JSON.stringify({ hours: 2.5, billable: true }),
        ipAddress: '192.168.1.101',
      },
    }),
    prisma.auditLog.create({
      data: {
        firmId: firm.id,
        userId: paralegal.id,
        action: 'DOCUMENT_DOWNLOADED',
        resourceType: 'Document',
        resourceId: documents[2].id,
        metadata: JSON.stringify({ filename: 'riverside-complaint.pdf' }),
        ipAddress: '192.168.1.102',
      },
    }),
  ]);
  console.log(`✓ Created ${auditLogs.length} audit logs`);

  // ============ KNOWLEDGE DOCUMENTS ============
  const knowledgeDocs = await Promise.all([
    prisma.knowledgeDocument.create({
      data: {
        firmId: firm.id,
        title: 'Non-Compete Enforcement in New York - Best Practices',
        fileType: 'ARTICLE',
        practiceArea: 'Employment',
        docType: 'GUIDE',
        tags: ['non-compete', 'new york', 'employment law', 'enforceability'],
        status: 'COMPLETED',
      },
    }),
    prisma.knowledgeDocument.create({
      data: {
        firmId: firm.id,
        title: 'M&A Due Diligence Checklist',
        fileType: 'CHECKLIST',
        practiceArea: 'Corporate',
        docType: 'CHECKLIST',
        tags: ['due diligence', 'acquisition', 'mergers', 'm&a'],
        status: 'COMPLETED',
      },
    }),
  ]);
  console.log(`✓ Created ${knowledgeDocs.length} knowledge documents`);

  // ============ LITIGATION CASES ============
  const litigationCases = await Promise.all([
    prisma.litigationCase.create({
      data: {
        firmId: firm.id,
        matterId: matters[1].id,
        name: 'Riverside Property v. City of Maplewood - Eminent Domain',
        jurisdiction: 'New York Supreme Court',
        claimTypes: JSON.stringify(['Eminent Domain', 'Just Compensation', 'Regulatory Taking']),
        facts: 'City seeks to take 12 acres of commercial property for public park. Property worth estimated at $8-10M.',
        strategy:
          'Challenge valuation, present comparable sales analysis, expert witness testimony on fair market value.',
      },
    }),
  ]);
  console.log(`✓ Created ${litigationCases.length} litigation cases`);

  // ============ DUE DILIGENCE PROJECTS ============
  const ddProjects = await Promise.all([
    prisma.dueDiligenceProject.create({
      data: {
        firmId: firm.id,
        matterId: matters[0].id,
        name: 'TechCorp - DataVault Acquisition Due Diligence',
        dealType: 'ASSET_PURCHASE',
        status: 'ACTIVE',
        reportData: JSON.stringify({
          summary: 'Ongoing due diligence for $45M acquisition',
          documentsReviewed: 245,
          issuesIdentified: 12,
          riskRating: 'MODERATE',
        }),
      },
    }),
  ]);
  console.log(`✓ Created ${ddProjects.length} due diligence projects`);

  // ============ WORKFLOWS ============
  const workflows = await Promise.all([
    prisma.workflowTemplate.create({
      data: {
        firmId: firm.id,
        name: 'Client Onboarding - Auto Engagement Letter',
        description: 'Automatically generate engagement letter when new matter created',
        trigger: 'matter_created',
        conditions: JSON.stringify([{ field: 'status', operator: 'equals', value: 'OPEN' }]),
        actions: JSON.stringify([{ type: 'generate_draft', docType: 'ENGAGEMENT_LETTER' }]),
        isActive: true,
      },
    }),
    prisma.workflowTemplate.create({
      data: {
        firmId: firm.id,
        name: 'Time Entry to Invoice - Auto Generate',
        description: 'Automatically generate invoice when time entries reach $5000 threshold',
        trigger: 'time_entry_created',
        conditions: JSON.stringify([{ field: 'total_hours_billable', operator: 'gte', value: 5000 }]),
        actions: JSON.stringify([{ type: 'create_invoice' }]),
        isActive: true,
      },
    }),
  ]);
  console.log(`✓ Created ${workflows.length} workflow templates`);

  // ============ SUMMARY ============
  console.log('\n' + '='.repeat(60));
  console.log('✨ DATABASE SEEDED SUCCESSFULLY!');
  console.log('='.repeat(60));
  console.log('\n📊 Summary:');
  console.log(`  • Firm: ${firm.name}`);
  console.log(`  • Users created: 3 (1 Admin, 1 Attorney, 1 Paralegal)`);
  console.log(`  • Clients: ${clients.length}`);
  console.log(`  • Matters: ${matters.length}`);
  console.log(`  • Documents: ${documents.length}`);
  console.log(`  • Deadlines: ${deadlines.length}`);
  console.log(`  • Time entries: ${timeEntries.length}`);
  console.log(`  • Drafts: ${drafts.length}`);
  console.log(`  • Clauses: ${clauses.length}`);
  console.log(`  • Research queries: ${researchQueries.length}`);
  console.log(`  • Invoices: ${invoices.length}`);
  console.log(`  • Intakes: ${intakes.length}`);
  console.log(`  • Audit logs: ${auditLogs.length}`);
  console.log(`  • Knowledge docs: ${knowledgeDocs.length}`);
  console.log(`  • Litigation cases: ${litigationCases.length}`);
  console.log(`  • DD projects: ${ddProjects.length}`);
  console.log(`  • Workflows: ${workflows.length}`);

  console.log('\n🔐 Login Credentials:');
  console.log(`  Email: demo@lexai.com`);
  console.log(`  Password: Demo@1234`);

  console.log('\n📍 Other Users:');
  console.log(`  Attorney: james.mitchell@lexai.com (Demo@1234)`);
  console.log(`  Paralegal: sarah.johnson@lexai.com (Demo@1234)`);

  console.log('\n🚀 Start the app with: npm run dev');
  console.log('   Then visit: http://localhost:3000/login\n');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
