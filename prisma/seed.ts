import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo firm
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

  console.log('Created firm:', firm.name);

  // Create admin user
  const hashedPassword = await bcrypt.hash('demo1234', 10);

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

  console.log('Created admin user:', adminUser.email);

  // Create secondary attorney
  const attorney2 = await prisma.user.upsert({
    where: { email: 'james@lexai.com' },
    update: {},
    create: {
      email: 'james@lexai.com',
      name: 'James Mitchell',
      password: hashedPassword,
      role: 'ATTORNEY',
      firmId: firm.id,
    },
  });

  console.log('Created attorney:', attorney2.email);

  // Create sample matters
  const matter1 = await prisma.matter.upsert({
    where: { id: 'matter-001' },
    update: {},
    create: {
      id: 'matter-001',
      title: 'TechCorp Acquisition of DataVault Inc.',
      type: 'MERGERS_ACQUISITIONS',
      status: 'ACTIVE',
      clientName: 'TechCorp Global',
      jurisdiction: 'Delaware',
      description:
        'Representing TechCorp Global in the $45M acquisition of DataVault Inc. Includes due diligence, asset purchase agreement drafting, and regulatory filings.',
      firmId: firm.id,
      assignedTo: adminUser.id,
    },
  });

  const matter2 = await prisma.matter.upsert({
    where: { id: 'matter-002' },
    update: {},
    create: {
      id: 'matter-002',
      title: 'Riverside Property v. City of Maplewood',
      type: 'LITIGATION',
      status: 'ACTIVE',
      clientName: 'Riverside Property Holdings LLC',
      jurisdiction: 'New York',
      description:
        'Eminent domain dispute. Client seeks just compensation for taking of 12-acre commercial parcel. Case is in discovery phase.',
      firmId: firm.id,
      assignedTo: adminUser.id,
    },
  });

  const matter3 = await prisma.matter.upsert({
    where: { id: 'matter-003' },
    update: {},
    create: {
      id: 'matter-003',
      title: 'NovaPharma Employment Contract Review',
      type: 'EMPLOYMENT',
      status: 'OPEN',
      clientName: 'NovaPharma Solutions',
      jurisdiction: 'California',
      description:
        'Review and negotiation of executive employment agreements for three C-suite hires. Includes non-compete and IP assignment clauses.',
      firmId: firm.id,
      assignedTo: attorney2.id,
    },
  });

  console.log('Created matters:', matter1.title, matter2.title, matter3.title);

  // Create deadlines
  const now = new Date();

  const deadlines = [
    {
      id: 'deadline-001',
      title: 'File Answer to Complaint',
      description: 'Must file answer to eminent domain complaint in Riverside matter',
      dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
      status: 'PENDING',
      priority: 'HIGH',
      matterId: matter2.id,
      dependsOn: '[]',
      reminders: JSON.stringify([{ days: 1, sent: false }, { days: 3, sent: false }]),
    },
    {
      id: 'deadline-002',
      title: 'Complete Due Diligence Review',
      description: 'Finish review of all DataVault financial and legal documents',
      dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      matterId: matter1.id,
      dependsOn: '[]',
      reminders: JSON.stringify([{ days: 2, sent: false }]),
    },
    {
      id: 'deadline-003',
      title: 'Draft Asset Purchase Agreement',
      description: 'Initial draft of APA for TechCorp acquisition',
      dueDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
      status: 'PENDING',
      priority: 'HIGH',
      matterId: matter1.id,
      dependsOn: '["deadline-002"]',
      reminders: JSON.stringify([{ days: 3, sent: false }]),
    },
    {
      id: 'deadline-004',
      title: 'Discovery Responses Due',
      description: 'Respond to City of Maplewood first set of discovery requests',
      dueDate: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000), // 10 days from now
      status: 'PENDING',
      priority: 'MEDIUM',
      matterId: matter2.id,
      dependsOn: '["deadline-001"]',
      reminders: JSON.stringify([{ days: 2, sent: false }]),
    },
    {
      id: 'deadline-005',
      title: 'Review NovaPharma Employment Agreements',
      description: 'Complete initial review and markup of three executive employment agreements',
      dueDate: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
      status: 'PENDING',
      priority: 'MEDIUM',
      matterId: matter3.id,
      dependsOn: '[]',
      reminders: JSON.stringify([{ days: 1, sent: false }]),
    },
  ];

  for (const deadline of deadlines) {
    await prisma.deadline.upsert({
      where: { id: deadline.id },
      update: {},
      create: deadline,
    });
  }

  console.log('Created', deadlines.length, 'deadlines');

  // Create sample time entries
  const timeEntries = [
    {
      description: 'Reviewed and analyzed DataVault financial statements and IP portfolio',
      hours: 3.5,
      billableHours: 3.5,
      rate: 450,
      narrative:
        'Analysis of target company financial statements, intellectual property portfolio, and pending litigation matters in connection with proposed acquisition.',
      matterId: matter1.id,
      userId: adminUser.id,
      date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      billable: true,
      billed: false,
    },
    {
      description: 'Call with client re: acquisition timeline and board approval process',
      hours: 1.0,
      billableHours: 1.0,
      rate: 450,
      narrative:
        'Conference call with TechCorp executive team regarding acquisition timeline, board approval requirements, and antitrust notification obligations.',
      matterId: matter1.id,
      userId: adminUser.id,
      date: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      billable: true,
      billed: false,
    },
    {
      description: 'Drafted motion to compel discovery responses',
      hours: 4.0,
      billableHours: 4.0,
      rate: 450,
      narrative:
        'Prepared motion to compel defendant to produce documents responsive to first set of document requests; researched applicable case law on discovery obligations in eminent domain proceedings.',
      matterId: matter2.id,
      userId: adminUser.id,
      date: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      billable: true,
      billed: true,
    },
    {
      description: 'Initial review of NovaPharma exec agreements',
      hours: 2.5,
      billableHours: 2.5,
      rate: 350,
      narrative:
        'Initial review of three executive employment agreements for senior hires; identified key issues with non-compete scope, IP assignment provisions, and severance triggers.',
      matterId: matter3.id,
      userId: attorney2.id,
      date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      billable: true,
      billed: false,
    },
  ];

  for (const entry of timeEntries) {
    await prisma.timeEntry.create({ data: entry });
  }

  console.log('Created', timeEntries.length, 'time entries');

  console.log('\nSeed complete!');
  console.log('Login credentials: demo@lexai.com / demo1234');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
