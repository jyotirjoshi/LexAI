/**
 * Exchange rate fetching with Redis cache (6h TTL)
 * Uses ExchangeRate-API free tier — 1,500 calls/month
 */
import { getCachedRate, setCachedRate } from '@/lib/cache';

const BASE_URL = 'https://v6.exchangerate-api.com/v6';

export async function getExchangeRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;

  const cached = await getCachedRate(from, to);
  if (cached) return cached;

  const apiKey = process.env.EXCHANGE_RATE_API_KEY;
  if (!apiKey) {
    // Fallback static rates for demo
    const fallback: Record<string, number> = {
      'GBP:USD': 1.27, 'GBP:EUR': 1.17, 'USD:GBP': 0.79,
      'USD:EUR': 0.92, 'EUR:GBP': 0.85, 'EUR:USD': 1.09,
    };
    return fallback[`${from}:${to}`] ?? 1;
  }

  try {
    const res = await fetch(`${BASE_URL}/${apiKey}/pair/${from}/${to}`, { next: { revalidate: 21600 } });
    if (!res.ok) throw new Error(`ExchangeRate API error: ${res.status}`);
    const data = await res.json() as { conversion_rate: number };
    const rate = data.conversion_rate;
    await setCachedRate(from, to, rate);
    return rate;
  } catch {
    return 1;
  }
}

export function formatCurrency(amount: number, currency = 'GBP'): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
}
