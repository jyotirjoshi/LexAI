/**
 * Redis cache using Upstash — 24h TTL for AI responses
 * Falls back gracefully if Redis is not configured
 */
import { createHash } from 'crypto';

let redis: import('@upstash/redis').Redis | null = null;

async function getRedis() {
  if (redis) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const { Redis } = await import('@upstash/redis');
  redis = new Redis({ url, token });
  return redis;
}

export function cacheKey(...parts: string[]): string {
  return createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32);
}

const TTL_24H = 86400;

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const r = await getRedis();
    if (!r) return null;
    const val = await r.get<T>(key);
    return val ?? null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttl = TTL_24H): Promise<void> {
  try {
    const r = await getRedis();
    if (!r) return;
    await r.set(key, value, { ex: ttl });
  } catch {
    // non-fatal
  }
}

export async function cacheDel(key: string): Promise<void> {
  try {
    const r = await getRedis();
    if (!r) return;
    await r.del(key);
  } catch {
    // non-fatal
  }
}

/** Cache daily exchange rates — 6h TTL */
export async function getCachedRate(from: string, to: string): Promise<number | null> {
  return cacheGet<number>(`rate:${from}:${to}`);
}

export async function setCachedRate(from: string, to: string, rate: number): Promise<void> {
  await cacheSet(`rate:${from}:${to}`, rate, 21600); // 6h
}
