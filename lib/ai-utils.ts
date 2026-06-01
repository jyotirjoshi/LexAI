const DEFAULT_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
  'that',
  'this',
  'those',
  'these',
  'what',
  'which',
  'who',
  'whom',
  'when',
  'where',
  'why',
  'how',
]);

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function truncateText(value: string, maxLength: number): string {
  const text = normalizeWhitespace(value);
  if (text.length <= maxLength) return text;

  const slice = text.slice(0, maxLength);
  const lastBoundary = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('\n'), slice.lastIndexOf('; '), slice.lastIndexOf(', '));
  if (lastBoundary > Math.max(120, maxLength * 0.6)) {
    return slice.slice(0, lastBoundary + 1).trim();
  }
  return `${slice.trimEnd()}…`;
}

export function tokenizeSearchText(value: string): string[] {
  return normalizeWhitespace(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .filter((token) => token.length > 2 && !DEFAULT_STOP_WORDS.has(token));
}

export function extractJsonCandidate(raw: string): string {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }

  const firstObject = trimmed.indexOf('{');
  const firstArray = trimmed.indexOf('[');
  const start = firstObject === -1 ? firstArray : firstArray === -1 ? firstObject : Math.min(firstObject, firstArray);

  if (start >= 0) {
    const endObject = trimmed.lastIndexOf('}');
    const endArray = trimmed.lastIndexOf(']');
    const end = Math.max(endObject, endArray);
    if (end > start) {
      return trimmed.slice(start, end + 1).trim();
    }
  }

  return trimmed;
}

export function parseJsonResponse<T>(raw: string): T {
  const candidate = extractJsonCandidate(raw)
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/^\uFEFF/, '');

  return JSON.parse(candidate) as T;
}

export function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
