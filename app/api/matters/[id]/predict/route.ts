import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  const { id: matterId } = await params;
  const body = await req.json().catch(() => ({}));
  const additionalContext = body.additionalContext || '';

  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId: user.firmId ?? '' },
    include: {
      documents: { select: { originalName: true, summary: true, riskScore: true }, take: 10 },
      deadlines: { select: { title: true, status: true }, take: 10 },
      timeEntries: { select: { description: true, hours: true }, take: 20 },
    },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  const systemPrompt = `You are Lex, an AI legal analysis engine for a law firm. You analyze matters to provide case outcome predictions based on comparable cases and legal patterns. You are factual, calibrated, and honest about uncertainty.

CRITICAL RULES:
1. Always acknowledge uncertainty — never state outcomes as certain
2. Frame all analysis as "based on comparable cases" not "you will win/lose"
3. Provide specific, actionable strategic recommendations
4. Include realistic confidence levels based on data quality
5. For UK jurisdiction, reference BAILII, SRA guidelines, Civil Procedure Rules
6. For US jurisdictions, reference Federal Rules, state statutes, ABA guidelines
7. Always include the disclaimer that this is AI analysis, not legal advice

Output ONLY valid JSON matching this schema exactly:
{
  "probability": <0-100 integer — win probability based on comparable cases>,
  "confidence": <"HIGH"|"MEDIUM"|"LOW" — based on data quality>,
  "settlementRecommendation": <string — specific settlement strategy>,
  "comparableCases": [{ "citation": <string>, "outcome": <string>, "similarity": <"Very High"|"High"|"Moderate"> }],
  "strategicRecommendations": [<string>, ...],
  "riskFactors": [<string>, ...],
  "strengths": [<string>, ...],
  "estimatedTimelineMonths": <integer or null>,
  "estimatedCostRange": { "low": <integer>, "high": <integer> } or null,
  "disclaimer": "AI-generated analysis based on comparable case patterns. Not legal advice. All probabilities must be verified by a qualified attorney. Citations must be confirmed in official legal databases before use in court filings."
}`;

  const userPrompt = `Analyze this matter and provide a case outcome prediction:

MATTER DETAILS:
- Title: ${matter.title}
- Type: ${matter.type}
- Status: ${matter.status}
- Jurisdiction: ${matter.jurisdiction || 'Not specified'}
- Client: ${matter.clientName}
- Description: ${matter.description || 'Not provided'}

DOCUMENTS (${matter.documents.length}):
${matter.documents.map(d => `- ${d.originalName}${d.summary ? `: ${d.summary.slice(0, 200)}` : ''}${d.riskScore ? ` (Risk: ${d.riskScore}/100)` : ''}`).join('\n') || 'None uploaded'}

DEADLINES (${matter.deadlines.length}):
${matter.deadlines.map(d => `- ${d.title} [${d.status}]`).join('\n') || 'None'}

BILLABLE WORK (${matter.timeEntries.length} entries):
${matter.timeEntries.slice(0, 5).map(e => `- ${e.description} (${e.hours}h)`).join('\n') || 'None'}

ADDITIONAL CONTEXT:
${additionalContext || 'None provided'}

Based on this information, provide a structured case prediction. If jurisdiction is UK, reference English law and BAILII. If US, reference federal/state rules. Be calibrated about uncertainty — if insufficient data, set confidence to LOW.`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-opus-4-5',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') {
      return NextResponse.json({ error: 'Invalid AI response' }, { status: 500 });
    }

    // Parse JSON from response (may be wrapped in code blocks)
    const rawText = content.text.trim();
    const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]+?)\s*```/) || [null, rawText];
    const prediction = JSON.parse(jsonMatch[1] ?? rawText);

    return NextResponse.json({ prediction });
  } catch (err) {
    console.error('Prediction error:', err);

    // Structured fallback when AI is unavailable
    const fallback = {
      probability: 50,
      confidence: 'LOW',
      settlementRecommendation: 'Insufficient data for a confident recommendation. Consider gathering more case materials and consulting with senior counsel before advising on settlement strategy.',
      comparableCases: [],
      strategicRecommendations: [
        'Upload all relevant documents including pleadings, correspondence, and evidence to improve prediction accuracy.',
        'Ensure the matter description includes key facts, dates, and legal theories.',
        'Record all time entries with detailed narratives to help build case context.',
      ],
      riskFactors: ['Insufficient case data for accurate risk assessment'],
      strengths: ['Matter data is being compiled'],
      estimatedTimelineMonths: null,
      estimatedCostRange: null,
      disclaimer: 'AI analysis unavailable — prediction engine returned a fallback response. This is not legal advice.',
    };

    return NextResponse.json({ prediction: fallback });
  }
}
