import { NextRequest } from 'next/server';
import { processDocusignWebhook } from '@/lib/esign/webhook';

export async function POST(req: NextRequest) {
  return processDocusignWebhook(req);
}
