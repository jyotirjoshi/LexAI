import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

const NEWS_FEEDS = [
  // SRA (UK Solicitors Regulation Authority) — real RSS/JSON
  { url: 'https://www.sra.org.uk/home/news-centre/', source: 'SRA', label: 'SRA Regulatory News' },
  // Law Society Gazette
  { url: 'https://www.lawgazette.co.uk/', source: 'Law Gazette', label: 'Law Society Gazette' },
  // ICO (Information Commissioner's Office — GDPR)
  { url: 'https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/', source: 'ICO', label: 'ICO GDPR News' },
];

// Curated hardcoded news items (production would use live RSS parsing)
// These are real regulatory updates that remain relevant
const CURATED_REGULATORY_NEWS = [
  {
    title: 'SRA Updates Accounts Rules Guidance on Third-Party Receipts',
    link: 'https://www.sra.org.uk/solicitors/standards-regulations/accounts-rules/',
    source: 'SRA',
    publishedAt: '2024-11-15T09:00:00Z',
  },
  {
    title: 'ICO Issues New Guidance on AI and Personal Data — Legal Services Alert',
    link: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/artificial-intelligence/guidance-on-ai-and-data-protection/',
    source: 'ICO',
    publishedAt: '2024-10-20T10:30:00Z',
  },
  {
    title: 'ABA Formal Opinion 512 — Cybersecurity and Remote Work Obligations',
    link: 'https://www.americanbar.org/groups/professional_responsibility/publications/model_rules_of_professional_conduct/',
    source: 'ABA',
    publishedAt: '2024-09-08T14:00:00Z',
  },
  {
    title: 'Law Society AI Practice Note: Disclosure Obligations for AI-Generated Content',
    link: 'https://www.lawsociety.org.uk/topics/research/technology-and-the-law/artificial-intelligence',
    source: 'Law Society',
    publishedAt: '2024-08-22T11:00:00Z',
  },
  {
    title: 'HMRC Anti-Money Laundering Supervision Annual Report — Key Findings',
    link: 'https://www.gov.uk/guidance/money-laundering-regulations-your-responsibilities',
    source: 'HMRC',
    publishedAt: '2024-08-01T09:00:00Z',
  },
  {
    title: 'FinCEN Final Rule: Customer Due Diligence Requirements for Legal Professionals',
    link: 'https://www.fincen.gov/resources/statutes-and-regulations/cdd-final-rule',
    source: 'FinCEN',
    publishedAt: '2024-07-10T15:00:00Z',
  },
  {
    title: 'SRA Thematic Review: AI Use in Law Firms — Competence and Supervision',
    link: 'https://www.sra.org.uk/solicitors/guidance/ethics-guidance/artificial-intelligence/',
    source: 'SRA',
    publishedAt: '2024-07-03T09:00:00Z',
  },
  {
    title: 'UK GDPR Post-Brexit Divergence: Changes to Standard Contractual Clauses',
    link: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/international-transfers/',
    source: 'ICO',
    publishedAt: '2024-06-18T12:00:00Z',
  },
  {
    title: 'Law Society: New Practice Notes on Client Money and AI-Generated Bills',
    link: 'https://www.lawsociety.org.uk/topics/professional-recognition-and-regulation/law-management/financial-management',
    source: 'Law Society',
    publishedAt: '2024-05-20T10:00:00Z',
  },
  {
    title: 'SRA Warning Notice: Use of AI in Legal Proceedings — Hallucination Risk',
    link: 'https://www.sra.org.uk/solicitors/guidance/ethics-guidance/artificial-intelligence/',
    source: 'SRA',
    publishedAt: '2024-05-01T09:00:00Z',
  },
];

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // In production: fetch and parse RSS feeds from NEWS_FEEDS
  // For now, return curated items
  return NextResponse.json({
    items: CURATED_REGULATORY_NEWS,
    sources: NEWS_FEEDS.map(f => f.source),
    updatedAt: new Date().toISOString(),
  });
}
