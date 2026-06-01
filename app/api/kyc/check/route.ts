import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';

type ScreeningResult = {
  name: string;
  source: string;
  matchScore: number;
  notes: string;
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function similarity(left: string, right: string): number {
  const a = normalize(left);
  const b = normalize(right);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.92;

  const aTokens = new Set(a.split(' '));
  const bTokens = new Set(b.split(' '));
  const overlap = Array.from(aTokens).filter((token) => bTokens.has(token)).length;
  return overlap / Math.max(aTokens.size, bTokens.size);
}

async function loadOpenSanctionsWatchlist(): Promise<Array<{ name: string; source: string; aliases?: string[] }>> {
  const url = process.env.OPEN_SANCTIONS_DATA_URL;
  if (!url) return [];

  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return [];

    const payload = await response.json();
    if (!Array.isArray(payload)) return [];

    return payload
      .map((entry) => {
        if (typeof entry === 'string') {
          return { name: entry, source: 'OpenSanctions dataset' };
        }

        if (entry && typeof entry === 'object') {
          const record = entry as { name?: unknown; aliases?: unknown; source?: unknown };
          const name = typeof record.name === 'string' ? record.name : '';
          if (!name) return null;
          const aliases = Array.isArray(record.aliases) ? record.aliases.filter((alias) => typeof alias === 'string') as string[] : [];
          return { name, aliases, source: typeof record.source === 'string' ? record.source : 'OpenSanctions dataset' };
        }

        return null;
      })
      .filter((entry): entry is { name: string; source: string; aliases?: string[] } => Boolean(entry));
  } catch {
    return [];
  }
}

function assessPepRisk(name: string): ScreeningResult {
  const normalized = normalize(name);
  const pepKeywords = ['minister', 'senator', 'governor', 'ambassador', 'director general', 'mayor', 'judge', 'royal family'];
  const hit = pepKeywords.find((keyword) => normalized.includes(keyword));
  return {
    name,
    source: 'PEP heuristic',
    matchScore: hit ? 0.85 : 0.05,
    notes: hit ? `Possible politically exposed person keyword match: ${hit}` : 'No obvious PEP indicators detected by heuristic scan.',
  };
}

async function resolveClientFromPayload(firmId: string, body: Record<string, unknown>) {
  const clientId = String(body.clientId || '').trim();
  if (clientId) {
    const client = await prisma.client.findFirst({ where: { id: clientId, firmId } });
    if (client) return client;
  }

  const intakeId = String(body.intakeId || '').trim();
  if (!intakeId) return null;

  const intake = await prisma.intake.findFirst({ where: { id: intakeId, firmId } });
  if (!intake) return null;

  if (intake.clientId) {
    const existing = await prisma.client.findFirst({ where: { id: intake.clientId, firmId } });
    if (existing) return existing;
  }

  const existingByEmail = await prisma.client.findFirst({
    where: { firmId, email: intake.email },
  });

  if (existingByEmail) return existingByEmail;

  return prisma.client.create({
    data: {
      name: `${intake.firstName} ${intake.lastName}`,
      email: intake.email,
      phone: intake.phone,
      type: 'INDIVIDUAL',
      status: 'LEAD',
      firmId,
    },
  });
}

function overallStatus(sanctionsScore: number, pepScore: number, idVerified: boolean): string {
  if (sanctionsScore >= 0.75) return 'SANCTIONS_HIT';
  if (pepScore >= 0.75) return idVerified ? 'REVIEW_REQUIRED' : 'PEP_REVIEW_REQUIRED';
  if (!idVerified) return 'ID_REQUIRED';
  return 'CLEARED';
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const intakeId = String(req.nextUrl.searchParams.get('intakeId') || '').trim();
  const clientId = String(req.nextUrl.searchParams.get('clientId') || '').trim();

  const client = clientId
    ? await prisma.client.findFirst({ where: { id: clientId, firmId: user.firmId } })
    : intakeId
      ? await prisma.intake.findFirst({
          where: { id: intakeId, firmId: user.firmId },
          include: { client: true },
        }).then((intake) => intake?.client || null)
      : null;

  const records = client
    ? await prisma.kycRecord.findMany({
        where: { clientId: client.id, firmId: user.firmId },
        orderBy: { checkedAt: 'desc' },
      })
    : [];

  const intake = intakeId
    ? await prisma.intake.findFirst({ where: { id: intakeId, firmId: user.firmId }, include: { client: true } })
    : null;

  return NextResponse.json({ intake, client, records });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const body = await req.json();
  const idVerified = Boolean(body.idVerified);
  const sourceFundsDeclaration = String(body.sourceFundsDeclaration || '').trim();
  const notes = String(body.notes || '').trim();

  const client = await resolveClientFromPayload(user.firmId, body);
  if (!client) {
    return NextResponse.json({ error: 'clientId or intakeId is required' }, { status: 400 });
  }

  const screeningName = String(body.screeningName || client.name || '').trim();
  const watchlist = await loadOpenSanctionsWatchlist();
  const matches = watchlist
    .map((entry) => {
      const candidateNames = [entry.name, ...(entry.aliases || [])];
      const best = candidateNames.reduce((max, candidate) => Math.max(max, similarity(screeningName, candidate)), 0);
      return {
        name: entry.name,
        source: entry.source,
        matchScore: Number(best.toFixed(3)),
        notes: best > 0.6 ? 'Potential sanctions match from OpenSanctions dataset.' : 'No high-confidence sanctions match.',
      };
    })
    .filter((entry) => entry.matchScore > 0.25)
    .sort((left, right) => right.matchScore - left.matchScore)
    .slice(0, 10);

  const pep = assessPepRisk(screeningName);
  const sanctionsHit = matches[0] || null;
  const sanctionsScore = sanctionsHit?.matchScore || 0;
  const pepScore = pep.matchScore;
  const status = overallStatus(sanctionsScore, pepScore, idVerified);

  const record = await prisma.kycRecord.create({
    data: {
      firmId: user.firmId,
      clientId: client.id,
      checkedById: user.id,
      sanctionsResult: JSON.stringify({ screeningName, matches, topMatch: sanctionsHit }),
      pepResult: JSON.stringify(pep),
      idVerified,
      sourceFundsDeclaration: sourceFundsDeclaration || null,
      overallStatus: status,
      notes: notes || null,
    },
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'KYC_CHECK_CREATE',
    resourceType: 'KycRecord',
    resourceId: record.id,
    after: { clientId: client.id, overallStatus: status, idVerified, sanctionsScore, pepScore },
  });

  return NextResponse.json({
    record,
    client,
    screening: {
      sanctionsMatches: matches,
      pep,
      overallStatus: status,
    },
  }, { status: 201 });
}