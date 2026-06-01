import prisma from '@/lib/db';
import { normalizeWhitespace, tokenizeSearchText, truncateText } from '@/lib/ai-utils';

export type ActivityWorkType = 'DRAFTING' | 'REVIEWING' | 'COMMUNICATING' | 'RESEARCHING' | 'MEETING' | 'CALL' | 'OTHER';

export interface ActivityCaptureInput {
  sourcePlatform?: string;
  sourceApp?: string;
  sourceDevice?: string;
  sourceLabel?: string;
  title?: string;
  subject?: string;
  description?: string;
  participantName?: string;
  participantEmail?: string;
  durationMinutes?: number;
  startedAt?: string | Date | null;
  endedAt?: string | Date | null;
  matterId?: string | null;
  clientId?: string | null;
  userId?: string | null;
  workType?: string;
  narrative?: string;
  confidence?: number;
  matchReason?: string;
  rawMetadata?: Record<string, unknown> | string | null;
  externalId?: string | null;
}

export interface ActivityMatchResult {
  matterId?: string;
  clientId?: string;
  confidence: number;
  reason: string;
}

function parseDate(value?: string | Date | null): Date | undefined {
  if (!value) return undefined;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function scoreTextMatch(haystack: string, needle: string): number {
  const normalizedHaystack = normalizeWhitespace(haystack).toLowerCase();
  const normalizedNeedle = normalizeWhitespace(needle).toLowerCase();
  if (!normalizedHaystack || !normalizedNeedle) return 0;

  let score = 0;
  if (normalizedHaystack.includes(normalizedNeedle)) score += 4;

  const tokens = tokenizeSearchText(normalizedNeedle);
  for (const token of tokens) {
    if (normalizedHaystack.includes(token)) score += token.length > 6 ? 1.5 : 1;
  }

  return score;
}

export function inferActivityWorkType(sourcePlatform: string, title: string, description: string): ActivityWorkType {
  const text = `${sourcePlatform} ${title} ${description}`.toLowerCase();
  if (/(email|message|outlook|gmail|mail)/.test(text)) return 'COMMUNICATING';
  if (/(call|phone|softphone|zoom call|teams call)/.test(text)) return 'CALL';
  if (/(review|read|redline|proof|analyz)/.test(text)) return 'REVIEWING';
  if (/(draft|write|edit|compose|prepare)/.test(text)) return 'DRAFTING';
  if (/(research|search|westlaw|lexis|case law)/.test(text)) return 'RESEARCHING';
  if (/(meeting|zoom|teams|conference)/.test(text)) return 'MEETING';
  return 'OTHER';
}

export async function matchActivityToMatter(firmId: string, input: ActivityCaptureInput): Promise<ActivityMatchResult> {
  if (input.matterId) {
    const matter = await prisma.matter.findFirst({
      where: { id: input.matterId, firmId },
      select: { id: true, clientId: true },
    });

    if (matter) {
      return { matterId: matter.id, clientId: matter.clientId ?? undefined, confidence: 1, reason: 'Explicit matter assignment provided.' };
    }
  }

  // If the captured participant email maps to a client, prefer that client's most recent matter.
  if (input.participantEmail) {
    const client = await prisma.client.findFirst({
      where: { firmId, email: { equals: input.participantEmail, mode: 'insensitive' } },
      select: { id: true, name: true },
    });

    if (client) {
      const recent = await prisma.matter.findFirst({
        where: { firmId, clientId: client.id },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true },
      });

      if (recent) {
        return {
          matterId: recent.id,
          clientId: client.id,
          confidence: 0.95,
          reason: `Matched by participant email to client '${client.name || client.id}' and recent matter '${recent.title}'.`,
        };
      }
    }
  }

  const searchText = normalizeWhitespace([
    input.title,
    input.description,
    input.subject,
    input.participantName,
    input.participantEmail,
    input.sourceLabel,
    input.sourceApp,
  ]
    .filter(Boolean)
    .join(' '));

  if (!searchText) {
    return { confidence: 0, reason: 'No searchable content provided.' };
  }

  const matters = await prisma.matter.findMany({
    where: {
      firmId,
      OR: [
        { title: { contains: searchText, mode: 'insensitive' } },
        { clientName: { contains: searchText, mode: 'insensitive' } },
        { description: { contains: searchText, mode: 'insensitive' } },
        { client: { OR: [{ name: { contains: searchText, mode: 'insensitive' } }, { company: { contains: searchText, mode: 'insensitive' } }] } },
      ],
    },
    select: {
      id: true,
      title: true,
      clientName: true,
      description: true,
      client: { select: { id: true, name: true, company: true, email: true } },
      createdAt: true,
    },
    take: 50,
  });

  let bestMatch: ActivityMatchResult | null = null;

  for (const matter of matters) {
    const pieces = [matter.title, matter.clientName, matter.description || '', matter.client?.name || '', matter.client?.company || '', matter.client?.email || ''];
    const score = pieces.reduce((total, piece) => total + scoreTextMatch(piece, searchText), 0);
    const recencyBoost = Math.max(0, 1 - (Date.now() - matter.createdAt.getTime()) / (1000 * 60 * 60 * 24 * 365));
    const confidence = Math.min(1, (score / 12) + recencyBoost * 0.1);

    if (!bestMatch || confidence > bestMatch.confidence) {
      bestMatch = {
        matterId: matter.id,
        clientId: matter.client?.id,
        confidence,
        reason: `Matched against matter '${truncateText(matter.title, 80)}' and client context.`,
      };
    }
  }

  if (!bestMatch) {
    return { confidence: 0, reason: 'No confident matter match found.' };
  }

  return bestMatch;
}

export function buildActivityTitle(input: ActivityCaptureInput): string {
  const source = normalizeWhitespace(input.sourcePlatform || 'MANUAL');
  const subject = normalizeWhitespace(input.subject || input.title || input.description || 'Captured activity');
  return truncateText(`${source}: ${subject}`, 120);
}

export function buildActivityDescription(input: ActivityCaptureInput): string {
  const parts = [input.subject, input.description, input.participantName, input.participantEmail].filter(Boolean).map((part) => normalizeWhitespace(String(part)));
  return truncateText(parts.join(' • ') || 'Captured activity', 500);
}

export function normalizeActivityPayload(input: ActivityCaptureInput) {
  const durationMinutes = Math.max(1, Math.round(Number(input.durationMinutes || 0) || 0));
  const startedAt = parseDate(input.startedAt);
  const endedAt = parseDate(input.endedAt);
  const sourcePlatform = normalizeWhitespace(input.sourcePlatform || 'MANUAL').toUpperCase();

  return {
    sourcePlatform,
    sourceApp: input.sourceApp ? truncateText(input.sourceApp, 80) : null,
    sourceDevice: input.sourceDevice ? truncateText(input.sourceDevice, 80) : null,
    sourceLabel: input.sourceLabel ? truncateText(input.sourceLabel, 120) : null,
    subject: input.subject ? truncateText(input.subject, 160) : null,
    title: buildActivityTitle(input),
    description: buildActivityDescription(input),
    participantName: input.participantName ? truncateText(input.participantName, 120) : null,
    participantEmail: input.participantEmail ? truncateText(input.participantEmail, 160) : null,
    durationMinutes,
    startedAt,
    endedAt,
    matterId: input.matterId || null,
    clientId: input.clientId || null,
    userId: input.userId || null,
    workType: normalizeWhitespace(input.workType || inferActivityWorkType(sourcePlatform, input.title || '', input.description || '')).toUpperCase(),
    narrative: input.narrative ? truncateText(input.narrative, 800) : null,
    confidence: Math.max(0, Math.min(1, Number(input.confidence ?? 0) || 0)),
    matchReason: input.matchReason ? truncateText(input.matchReason, 300) : null,
    rawMetadata: typeof input.rawMetadata === 'string' ? input.rawMetadata : JSON.stringify(input.rawMetadata || {}),
    externalId: input.externalId ? truncateText(input.externalId, 160) : null,
  };
}
