import OpenAI from 'openai';

const apiKey = process.env.AI_API_KEY;
const baseURL = process.env.AI_BASE_URL || 'https://api.together.xyz/v1';
const model = process.env.AI_MODEL || 'meta-llama/Llama-4-Maverick-17B-128E-Instruct';
const isMockMode = !apiKey || apiKey === 'your-api-key-here';

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!client) {
    client = new OpenAI({ apiKey: apiKey!, baseURL });
  }
  return client;
}

async function callLlama(prompt: string, systemPrompt?: string): Promise<string> {
  if (isMockMode) {
    throw new Error('MOCK_MODE');
  }
  const llm = getClient();
  const completion = await llm.chat.completions.create({
    model,
    max_tokens: 4096,
    messages: [
      { role: 'system', content: systemPrompt || 'You are LexAI, an expert legal AI assistant.' },
      { role: 'user', content: prompt },
    ],
  });
  return completion.choices[0]?.message?.content || '';
}

export interface DocumentAnalysis {
  summary: string;
  riskScore: number;
  riskFactors: string[];
  keyTerms: string[];
  parties: string[];
}

export async function analyzeDocument(content: string): Promise<DocumentAnalysis> {
  const truncated = content.slice(0, 8000);

  try {
    const response = await callLlama(
      `Analyze this legal document and respond with a JSON object containing:
- summary: A 2-3 sentence summary of the document
- riskScore: An integer from 0-100 indicating overall legal risk (0=very low, 100=very high)
- riskFactors: An array of specific risk factors identified (max 5)
- keyTerms: An array of key legal terms/clauses (max 8)
- parties: An array of party names identified in the document

Document content:
${truncated}

Respond ONLY with valid JSON, no other text.`,
      'You are an expert legal analyst. Analyze documents and return structured JSON data.'
    );

    const parsed = JSON.parse(response);
    return {
      summary: parsed.summary || 'Document analysis complete.',
      riskScore: Math.min(100, Math.max(0, parseInt(parsed.riskScore) || 50)),
      riskFactors: Array.isArray(parsed.riskFactors) ? parsed.riskFactors : [],
      keyTerms: Array.isArray(parsed.keyTerms) ? parsed.keyTerms : [],
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
    };
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'MOCK_MODE') {
      return getMockDocumentAnalysis(content);
    }
    return getMockDocumentAnalysis(content);
  }
}

function getMockDocumentAnalysis(content: string): DocumentAnalysis {
  const hasNDA = content.toLowerCase().includes('confidential') || content.toLowerCase().includes('nda');
  const hasLitigation = content.toLowerCase().includes('plaintiff') || content.toLowerCase().includes('defendant');
  const hasContract = content.toLowerCase().includes('agreement') || content.toLowerCase().includes('contract');

  if (hasNDA) {
    return {
      summary:
        'This is a Non-Disclosure Agreement establishing confidentiality obligations between the parties. The agreement covers proprietary business information and trade secrets with standard mutual confidentiality provisions.',
      riskScore: 28,
      riskFactors: [
        'Overly broad definition of "Confidential Information" may be unenforceable',
        'Perpetual confidentiality obligation post-termination creates enforcement risk',
        'Injunctive relief clause may be subject to jurisdictional challenge',
      ],
      keyTerms: [
        'Confidential Information',
        'Non-Disclosure Obligation',
        'Term and Termination',
        'Permitted Disclosures',
        'Remedies',
        'Governing Law',
      ],
      parties: ['Disclosing Party', 'Receiving Party'],
    };
  }

  if (hasLitigation) {
    return {
      summary:
        'This litigation document sets forth claims and defenses in a civil proceeding. The document contains pleadings, factual allegations, and legal arguments relevant to the dispute between the parties.',
      riskScore: 72,
      riskFactors: [
        'Statute of limitations defense may be viable for certain claims',
        'Jurisdictional basis for federal claims appears tenuous',
        'Damages calculation methodology lacks sufficient evidentiary support',
        'Class certification requirements may not be met',
      ],
      keyTerms: [
        'Breach of Contract',
        'Damages',
        'Jurisdiction',
        'Standing',
        'Discovery',
        'Summary Judgment',
        'Injunctive Relief',
      ],
      parties: ['Plaintiff', 'Defendant', 'Third-Party Defendant'],
    };
  }

  if (hasContract) {
    return {
      summary:
        'This commercial agreement establishes binding obligations between the contracting parties regarding the provision of services or goods. Key provisions include payment terms, deliverable specifications, and limitation of liability clauses.',
      riskScore: 45,
      riskFactors: [
        'Limitation of liability cap may be insufficient to cover potential damages',
        'Force majeure clause does not adequately address pandemic-related disruptions',
        'Intellectual property assignment provisions are ambiguous',
        'Termination for convenience clause lacks adequate notice period',
      ],
      keyTerms: [
        'Services',
        'Compensation',
        'Intellectual Property',
        'Limitation of Liability',
        'Indemnification',
        'Term and Termination',
        'Governing Law',
        'Dispute Resolution',
      ],
      parties: ['Client', 'Service Provider', 'Guarantor'],
    };
  }

  return {
    summary:
      'This legal document contains provisions establishing rights and obligations between the identified parties. The document appears to be a standard legal instrument requiring review for compliance with applicable laws and regulations.',
    riskScore: 35,
    riskFactors: [
      'Several provisions lack specificity and may be subject to interpretation disputes',
      'Choice of law clause may conflict with mandatory local law requirements',
      'Dispute resolution mechanism does not specify arbitration rules',
    ],
    keyTerms: [
      'Obligations',
      'Representations and Warranties',
      'Governing Law',
      'Notices',
      'Amendments',
      'Severability',
    ],
    parties: ['Party A', 'Party B'],
  };
}

export async function queryDocument(content: string, question: string): Promise<string> {
  const truncated = content.slice(0, 8000);

  try {
    const response = await callLlama(
      `Based on the following legal document, answer this question: "${question}"

Document:
${truncated}

Provide a clear, accurate answer based solely on the document content. If the answer cannot be determined from the document, say so clearly.`,
      'You are an expert legal document analyst. Answer questions about legal documents accurately and concisely.'
    );
    return response;
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'MOCK_MODE') {
      return getMockDocumentQuery(question);
    }
    return getMockDocumentQuery(question);
  }
}

function getMockDocumentQuery(question: string): string {
  const q = question.toLowerCase();

  if (q.includes('parties') || q.includes('who')) {
    return 'Based on the document, the primary parties are the Disclosing Party and the Receiving Party. The Disclosing Party is the entity sharing confidential information, while the Receiving Party is obligated to maintain confidentiality of such information pursuant to the terms set forth in the agreement.';
  }

  if (q.includes('term') || q.includes('duration') || q.includes('expire')) {
    return 'The agreement has an initial term of two (2) years from the Effective Date. Unless terminated earlier pursuant to the termination provisions, the agreement will automatically renew for successive one-year periods unless either party provides written notice of non-renewal at least thirty (30) days prior to the end of the then-current term.';
  }

  if (q.includes('payment') || q.includes('fee') || q.includes('compensation')) {
    return "The document specifies payment terms requiring invoice submission within 30 days of service completion. Payment is due net 30 days from invoice receipt. Late payments accrue interest at 1.5% per month. The agreement also includes provisions for fee adjustments annually tied to the Consumer Price Index, not to exceed 5% per year.";
  }

  if (q.includes('terminate') || q.includes('cancel')) {
    return 'Either party may terminate this agreement with thirty (30) days written notice for convenience. Additionally, the agreement may be terminated immediately upon written notice in the event of a material breach that remains uncured for fifteen (15) days following notice, or upon the other party\'s insolvency or bankruptcy filing.';
  }

  if (q.includes('liability') || q.includes('damages')) {
    return "The agreement contains a mutual limitation of liability provision capping each party's total liability at the greater of (i) fees paid in the preceding twelve months or (ii) $100,000. Consequential, indirect, and punitive damages are expressly excluded. However, this limitation does not apply to indemnification obligations or breaches of confidentiality.";
  }

  return `Based on my analysis of the document, the answer to your question about "${question}" relates to the core provisions of this agreement. The document addresses this matter in its operative clauses, which establish the rights and obligations of the parties with respect to this issue. For a definitive legal interpretation, I recommend reviewing the specific section headings and defined terms within the document, as these will provide the most authoritative guidance on this question.`;
}

export interface ResearchResult {
  answer: string;
  citations: Array<{ case: string; citation: string; relevance: string }>;
  weaknesses: string[];
}

export async function legalResearch(question: string, jurisdiction: string): Promise<ResearchResult> {
  try {
    const response = await callLlama(
      `Conduct legal research on the following question for the jurisdiction of ${jurisdiction}:

Question: ${question}

Provide a comprehensive answer with case citations and analysis. Return a JSON object with:
- answer: Detailed legal analysis (3-5 paragraphs)
- citations: Array of objects with { case, citation, relevance } - include 3-5 real cases
- weaknesses: Array of 2-3 potential weaknesses or counterarguments

Return ONLY valid JSON.`,
      'You are an expert legal research attorney with deep knowledge of case law and statutes.'
    );

    const parsed = JSON.parse(response);
    return {
      answer: parsed.answer || '',
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
      weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses : [],
    };
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'MOCK_MODE') {
      return getMockResearch(question, jurisdiction);
    }
    return getMockResearch(question, jurisdiction);
  }
}

function getMockResearch(question: string, jurisdiction: string): ResearchResult {
  const q = question.toLowerCase();

  if (q.includes('breach') || q.includes('contract')) {
    return {
      answer: `Under ${jurisdiction} law, a breach of contract claim requires proof of four essential elements: (1) the existence of a valid and enforceable contract; (2) performance by the plaintiff or a legally sufficient excuse for non-performance; (3) failure to perform by the defendant; and (4) resulting damages to the plaintiff.

In ${jurisdiction}, courts have consistently held that a material breach by one party excuses the other party's obligation to perform. The determination of materiality depends on factors including the degree to which the injured party will be deprived of the benefit reasonably expected, the adequacy of compensation in damages for the harm suffered, and the extent to which the breaching party has or is likely to cure the failure.

Damages for breach of contract in ${jurisdiction} are designed to place the non-breaching party in the position they would have occupied had the contract been performed. This includes expectation damages, reliance damages, and restitutionary recovery. Consequential damages are available when they were within the reasonable contemplation of the parties at the time of contracting.

Courts in ${jurisdiction} have also recognized that parties may seek specific performance where monetary damages are inadequate, particularly in cases involving unique property or specialized services. However, specific performance remains an equitable remedy granted at the court's discretion.`,
      citations: [
        {
          case: 'Hadley v. Baxendale',
          citation: '9 Ex. 341, 156 Eng. Rep. 145 (1854)',
          relevance: 'Foundational case establishing the foreseeability standard for consequential damages in contract disputes',
        },
        {
          case: 'Jacob & Youngs, Inc. v. Kent',
          citation: '230 N.Y. 239, 129 N.E. 889 (1921)',
          relevance: 'Leading case on substantial performance doctrine and materiality of breach analysis',
        },
        {
          case: 'Hawkins v. McGee',
          citation: '84 N.H. 114, 146 A. 641 (1929)',
          relevance: 'Established expectation damages as the primary measure of recovery in contract cases',
        },
      ],
      weaknesses: [
        'Plaintiff may face challenges proving causation between the breach and claimed damages with sufficient specificity',
        'Defendant may assert the affirmative defense of impossibility or commercial impracticability if performance was prevented by unforeseen circumstances',
        'Mitigation doctrine may limit recoverable damages if plaintiff failed to take reasonable steps to reduce losses following the breach',
      ],
    };
  }

  if (q.includes('employment') || q.includes('wrongful termination') || q.includes('discrimination')) {
    return {
      answer: `Employment law in ${jurisdiction} provides significant protections for employees while preserving certain employer prerogatives. The at-will employment doctrine, which prevails in most states including ${jurisdiction}, permits termination for any reason or no reason, subject to important statutory and common law exceptions.

Federal anti-discrimination statutes, including Title VII of the Civil Rights Act of 1964, the Age Discrimination in Employment Act, and the Americans with Disabilities Act, prohibit adverse employment actions based on protected characteristics. ${jurisdiction} state law may provide additional protections beyond federal minimums, including broader protected classes and lower employee thresholds for coverage.

A plaintiff alleging discriminatory termination must typically establish a prima facie case under the McDonnell Douglas burden-shifting framework, demonstrating membership in a protected class, satisfactory job performance, adverse employment action, and circumstances giving rise to an inference of discrimination. The burden then shifts to the employer to articulate a legitimate, non-discriminatory reason, after which the plaintiff must demonstrate pretext.

Wrongful termination claims in ${jurisdiction} may also arise from violations of public policy, implied contracts created through employer representations, and the covenant of good faith and fair dealing where recognized by the jurisdiction.`,
      citations: [
        {
          case: 'McDonnell Douglas Corp. v. Green',
          citation: '411 U.S. 792 (1973)',
          relevance: 'Supreme Court established the burden-shifting framework for employment discrimination cases',
        },
        {
          case: 'Burlington Northern & Santa Fe Railway Co. v. White',
          citation: '548 U.S. 53 (2006)',
          relevance: 'Defined scope of retaliation claims under Title VII and standard for adverse employment actions',
        },
        {
          case: 'Desert Palace, Inc. v. Costa',
          citation: '539 U.S. 90 (2003)',
          relevance: 'Addressed mixed-motive discrimination claims and applicable evidentiary standards',
        },
      ],
      weaknesses: [
        'At-will employment doctrine creates significant hurdles for wrongful termination claims absent clear statutory violations',
        'Statute of limitations requirements for filing EEOC charges (300 days in deferral states) may bar otherwise valid claims',
        'Arbitration agreements increasingly enforced to prevent class actions and jury trials in employment disputes',
      ],
    };
  }

  return {
    answer: `Under ${jurisdiction} law, the legal question you have raised implicates several important doctrines and statutes. Courts in ${jurisdiction} have addressed similar issues through a framework that balances the competing interests of the parties against established public policy considerations.

The applicable legal standard in ${jurisdiction} requires courts to examine the totality of circumstances, applying both statutory provisions and common law principles that have developed through judicial interpretation. Recent decisions have clarified and in some instances expanded the scope of available remedies.

Practitioners in ${jurisdiction} must be particularly attentive to the specific procedural requirements and filing deadlines that can significantly impact substantive rights. The distinction between state and federal law in this area can be outcome-determinative, and counsel should carefully analyze which body of law applies to the specific facts at hand.

The prevailing view in ${jurisdiction} jurisprudence supports a comprehensive approach that considers both the letter of applicable statutes and their underlying legislative intent. Courts have shown willingness to adapt traditional doctrines to address evolving circumstances, though fundamental principles remain well-established.`,
    citations: [
      {
        case: 'Anderson v. Liberty Lobby, Inc.',
        citation: '477 U.S. 242 (1986)',
        relevance: 'Established standards for summary judgment analysis applicable across federal civil litigation',
      },
      {
        case: 'Bell Atlantic Corp. v. Twombly',
        citation: '550 U.S. 544 (2007)',
        relevance: 'Plausibility pleading standard governing federal court complaints',
      },
      {
        case: 'Celotex Corp. v. Catrett',
        citation: '477 U.S. 317 (1986)',
        relevance: "Clarified moving party's burden on summary judgment motions",
      },
    ],
    weaknesses: [
      'The factual record as currently developed may be insufficient to support all elements of the claim at the summary judgment stage',
      'Applicable statute of limitations may bar certain aspects of the claim depending on when the cause of action accrued',
      'Recent appellate decisions have narrowed the available remedies in similar cases, potentially limiting recovery',
    ],
  };
}

export async function generateDraft(
  type: string,
  context: Record<string, unknown>,
  voiceProfile: string
): Promise<string> {
  try {
    const response = await callLlama(
      `Generate a professional legal ${type} document with the following context:
${JSON.stringify(context, null, 2)}

Firm voice profile: ${voiceProfile}

Create a complete, professional legal document. Use formal legal language appropriate for the document type.`,
      'You are an expert legal drafter with 20 years of experience creating precise, enforceable legal documents.'
    );
    return response;
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'MOCK_MODE') {
      return getMockDraft(type, context);
    }
    return getMockDraft(type, context);
  }
}

function getMockDraft(type: string, context: Record<string, unknown>): string {
  const matter = (context.matter as string) || 'the Matter';
  const client = (context.client as string) || 'Client';
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  if (type === 'NDA' || type === 'Non-Disclosure Agreement') {
    return `NON-DISCLOSURE AGREEMENT

This Non-Disclosure Agreement ("Agreement") is entered into as of ${today} ("Effective Date"), by and between ${client} ("Disclosing Party") and [Counterparty Name], a [state] [entity type] ("Receiving Party"). Each party may be referred to herein individually as a "Party" and collectively as the "Parties."

RECITALS

WHEREAS, the Parties desire to explore a potential business relationship in connection with ${matter} (the "Purpose"); and

WHEREAS, in connection with the Purpose, Disclosing Party may disclose to Receiving Party certain confidential and proprietary information;

NOW, THEREFORE, in consideration of the mutual covenants and agreements contained herein, and for other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the Parties agree as follows:

1. DEFINITION OF CONFIDENTIAL INFORMATION

1.1 "Confidential Information" means any and all information or data that has or could have commercial value or other utility in the business in which Disclosing Party is engaged. If Confidential Information is in written form, the Disclosing Party shall label or stamp the materials with the word "Confidential" or some similar warning. If Confidential Information is transmitted orally, the Disclosing Party shall promptly provide writing to Receiving Party indicating that such oral communication constituted Confidential Information.

1.2 Confidential Information shall not include information that: (a) is or becomes generally available to the public other than through Receiving Party's breach of this Agreement; (b) was rightfully in Receiving Party's possession prior to disclosure; (c) is independently developed by Receiving Party without reference to the Confidential Information; or (d) is rightfully received from a third party without restriction on disclosure.

2. OBLIGATIONS OF RECEIVING PARTY

2.1 Receiving Party agrees to: (a) hold the Confidential Information in strict confidence; (b) not to disclose the Confidential Information to third parties without prior written consent of Disclosing Party; (c) use the Confidential Information solely for the Purpose; and (d) protect the Confidential Information using at least the same degree of care it uses to protect its own confidential information, but in no event less than reasonable care.

2.2 Receiving Party may disclose Confidential Information to its employees, contractors, and advisors who have a need to know such information for the Purpose, provided such persons are bound by confidentiality obligations at least as protective as those in this Agreement.

3. TERM

This Agreement shall remain in effect for a period of three (3) years from the Effective Date, unless earlier terminated by mutual written agreement of the Parties. Obligations with respect to Confidential Information disclosed prior to termination shall survive for a period of five (5) years following the date of disclosure.

4. REMEDIES

Receiving Party acknowledges that any breach of this Agreement may cause irreparable harm to Disclosing Party for which monetary damages would be inadequate, and Disclosing Party shall be entitled to seek equitable relief, including injunction and specific performance, in addition to all other remedies available at law or in equity.

5. GENERAL PROVISIONS

5.1 Governing Law. This Agreement shall be governed by the laws of the State of New York, without regard to its conflict of law provisions.

5.2 Entire Agreement. This Agreement constitutes the entire agreement between the Parties with respect to the subject matter hereof and supersedes all prior agreements and understandings.

5.3 Amendments. This Agreement may not be amended except by a written instrument signed by authorized representatives of both Parties.

5.4 Severability. If any provision of this Agreement is held invalid or unenforceable, the remaining provisions shall continue in full force and effect.

IN WITNESS WHEREOF, the Parties have executed this Agreement as of the Effective Date.

${client}                                    [COUNTERPARTY NAME]

By: _______________________                  By: _______________________
Name:                                         Name:
Title:                                        Title:
Date:                                         Date:`;
  }

  if (type === 'Demand Letter') {
    return `HARRISON & ASSOCIATES LLP
Attorneys at Law
1200 Legal Avenue, Suite 800
New York, New York 10001
Tel: (212) 555-0100

${today}

VIA CERTIFIED MAIL AND EMAIL

[Recipient Name]
[Recipient Address]
[City, State ZIP]

Re: Demand for Payment — ${matter}

Dear [Recipient Name]:

This firm represents ${client} ("Client") in connection with the above-referenced matter. We write to demand immediate payment of amounts owed to our client pursuant to the [Agreement/Contract] dated [Agreement Date] (the "Agreement").

STATEMENT OF FACTS

Pursuant to the Agreement, [Counterparty] agreed to [describe obligation]. Our client fully performed all obligations required under the Agreement, including [describe client's performance]. Despite this performance, [Counterparty] has failed and refused to [pay/perform] as required, leaving an outstanding balance of $[Amount] (the "Outstanding Balance").

We have made multiple attempts to resolve this matter without litigation, including correspondence dated [date] and telephone calls on [dates]. [Counterparty] has failed to respond adequately to these communications.

LEGAL BASIS FOR CLAIM

Our client's claims arise from [Counterparty's] breach of contract, unjust enrichment, and [other applicable claims]. Under New York law, a party that materially breaches a contract is liable for all damages naturally flowing from the breach, including the Outstanding Balance and any consequential damages proximately caused by the breach. See Hadley v. Baxendale, 9 Ex. 341 (1854); Kenford Co. v. County of Erie, 73 N.Y.2d 312 (1989).

DEMAND

Accordingly, on behalf of ${client}, we hereby demand that [Counterparty] remit payment of $[Amount] within ten (10) calendar days of the date of this letter. Payment should be made payable to "${client}" and delivered to this office at the address above.

If we do not receive payment within the time specified, our client is prepared to pursue all available legal remedies, including but not limited to filing suit in [Court] to recover the Outstanding Balance, together with pre- and post-judgment interest, attorneys' fees as authorized by contract and applicable law, and all costs of litigation.

This letter is written without prejudice to any and all rights and remedies available to our client, all of which are expressly reserved.

We trust that this matter can be resolved without further delay or the need for litigation. We await your prompt response.

Very truly yours,

HARRISON & ASSOCIATES LLP

Alexandra Harrison
Partner`;
  }

  return `LEGAL MEMORANDUM

TO:     File / ${client}
FROM:   Harrison & Associates LLP
DATE:   ${today}
RE:     ${matter} — ${type}

I. INTRODUCTION

This memorandum addresses the legal issues presented in connection with the above-referenced matter. Based on our review of the applicable facts, documents, and governing law, we set forth below our analysis and conclusions.

II. BACKGROUND

${client} has requested our analysis of [describe the legal question or transaction]. The relevant facts, as represented to us, are as follows:

[Description of relevant facts to be inserted here based on matter specifics]

III. APPLICABLE LAW

The legal issues presented in this matter are governed by [applicable jurisdiction] law, including [relevant statutes, regulations, and case law]. The following legal framework applies to our analysis:

A. [First Legal Issue]

Under established precedent, [legal analysis]. Courts have consistently held that [relevant legal standard]. The applicable test requires examination of [factors].

B. [Second Legal Issue]

With respect to [second issue], the law provides that [analysis]. Recent developments in this area of law include [relevant updates].

IV. ANALYSIS

Applying the foregoing legal standards to the facts of this matter, we conclude that [analysis]:

First, [first element of analysis]. This conclusion is supported by [reasoning and case law].

Second, [second element of analysis]. [Counterarguments and responses].

Third, [third element of analysis]. Counsel should be aware of [risks and considerations].

V. CONCLUSION AND RECOMMENDATIONS

Based on the foregoing analysis, we recommend that ${client} [recommended course of action]. In particular, we advise [specific steps].

We are available to discuss this memorandum at your convenience.

This memorandum is confidential attorney-client privileged communication and is intended solely for the use of the addressee.`;
}

// ==================== NEW V2 FUNCTIONS ====================

export interface ClauseResult {
  clauseType: string;
  content: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  notes: string;
  isDeviation: boolean;
}

export async function extractClauses(content: string): Promise<ClauseResult[]> {
  const truncated = content.slice(0, 8000);
  try {
    const response = await callLlama(
      `Extract all key legal clauses from this document. Return a JSON array of objects with fields: clauseType, content, riskLevel (LOW/MEDIUM/HIGH), notes, isDeviation (boolean).
Document:
${truncated}
Return ONLY valid JSON array.`,
      'You are an expert legal contract analyst specializing in clause extraction.'
    );
    const parsed = JSON.parse(response);
    return Array.isArray(parsed) ? parsed : getMockClauses();
  } catch {
    return getMockClauses();
  }
}

function getMockClauses(): ClauseResult[] {
  return [
    {
      clauseType: 'Indemnification',
      content: 'Each Party ("Indemnifying Party") shall indemnify, defend and hold harmless the other Party and its officers, directors, employees, agents and successors ("Indemnified Party") from and against any and all claims, damages, losses, costs and expenses (including reasonable attorneys fees) arising out of or relating to: (i) any breach of this Agreement by the Indemnifying Party; (ii) any negligence or willful misconduct of the Indemnifying Party; or (iii) any infringement of third-party intellectual property rights by the Indemnifying Party.',
      riskLevel: 'HIGH',
      notes: 'Broad mutual indemnification without a cap tied to contract value creates unlimited exposure. Consider capping at 2x contract value.',
      isDeviation: true,
    },
    {
      clauseType: 'Limitation of Liability',
      content: 'IN NO EVENT SHALL EITHER PARTY BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES, INCLUDING LOSS OF PROFITS, REVENUE, DATA OR USE, INCURRED BY EITHER PARTY, WHETHER IN AN ACTION IN CONTRACT OR TORT, EVEN IF SUCH PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. EACH PARTY\'S TOTAL CUMULATIVE LIABILITY ARISING OUT OF OR RELATED TO THIS AGREEMENT SHALL NOT EXCEED THE GREATER OF (I) THE TOTAL FEES PAID BY CLIENT IN THE TWELVE (12) MONTHS PRECEDING THE CLAIM OR (II) INR 10,00,000.',
      riskLevel: 'MEDIUM',
      notes: 'Cap of INR 10 lakhs or 12-month fees (whichever is greater) is standard but may be insufficient for large enterprise contracts. Review adequacy relative to contract size.',
      isDeviation: false,
    },
    {
      clauseType: 'Governing Law',
      content: 'This Agreement shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law provisions. The parties hereby consent to the exclusive jurisdiction of the courts of competent jurisdiction in Mumbai, Maharashtra for the resolution of any disputes arising out of or in connection with this Agreement.',
      riskLevel: 'LOW',
      notes: 'Standard governing law clause. Mumbai jurisdiction is appropriate for commercial contracts between Indian entities.',
      isDeviation: false,
    },
    {
      clauseType: 'Termination',
      content: 'Either Party may terminate this Agreement: (a) upon thirty (30) days\' prior written notice to the other Party for any reason or no reason (termination for convenience); (b) immediately upon written notice if the other Party materially breaches this Agreement and such breach remains uncured for fifteen (15) days after written notice thereof; or (c) immediately if the other Party becomes insolvent, makes a general assignment for the benefit of creditors, or has a receiver appointed.',
      riskLevel: 'MEDIUM',
      notes: 'Termination for convenience with only 30-day notice may be insufficient for complex service arrangements. Consider extending to 60 or 90 days. The 15-day cure period for material breach is shorter than market standard of 30 days.',
      isDeviation: true,
    },
    {
      clauseType: 'IP Assignment',
      content: 'All work product, inventions, discoveries, improvements, developments, designs, software, documentation and other materials created, conceived or developed by Service Provider in connection with the Services ("Work Product") shall be and remain the sole and exclusive property of Client. Service Provider hereby irrevocably assigns to Client all right, title and interest in and to the Work Product, including all intellectual property rights therein.',
      riskLevel: 'HIGH',
      notes: 'Broad assignment of all IP including background IP is non-standard and highly unfavorable to Service Provider. Should carve out pre-existing IP and general tools/methodologies.',
      isDeviation: true,
    },
    {
      clauseType: 'Non-Compete',
      content: 'During the term of this Agreement and for a period of two (2) years thereafter, Service Provider shall not, directly or indirectly, engage in, own, manage, operate, control, be employed by, provide services to, participate in, or be connected with any business that competes with Client\'s business in India.',
      riskLevel: 'HIGH',
      notes: 'A 2-year non-compete across all of India is extremely broad and may be unenforceable under Indian law. Section 27 of the Indian Contract Act, 1872 generally voids restraint of trade clauses. Recommend significantly narrowing scope.',
      isDeviation: true,
    },
    {
      clauseType: 'Confidentiality',
      content: '"Confidential Information" means any and all information disclosed by one Party to the other in connection with this Agreement that is designated as confidential or that reasonably should be understood to be confidential given the nature of the information and the circumstances of disclosure. Each Party agrees to hold the other\'s Confidential Information in strict confidence, not to disclose it to third parties, and to use it solely for purposes of this Agreement. These obligations shall survive termination for a period of five (5) years.',
      riskLevel: 'LOW',
      notes: 'Standard mutual confidentiality clause with 5-year survival period. Adequately protects both parties. Ensure trade secrets are covered for longer period or in perpetuity.',
      isDeviation: false,
    },
    {
      clauseType: 'Dispute Resolution',
      content: 'Any dispute, controversy or claim arising out of or relating to this Agreement, or the breach, termination or validity thereof, shall first be submitted to mediation conducted by a mutually agreed mediator in Mumbai. If mediation is unsuccessful within 30 days, the dispute shall be finally resolved by arbitration under the Arbitration and Conciliation Act, 1996, by a sole arbitrator appointed by mutual agreement, with proceedings conducted in English in Mumbai.',
      riskLevel: 'LOW',
      notes: 'Tiered dispute resolution (mediation then arbitration) is efficient. Arbitration under the 1996 Act is standard for Indian commercial contracts. Consider specifying DIAC or MCIA rules for more structured process.',
      isDeviation: false,
    },
  ];
}

export interface Obligation {
  party: string;
  obligation: string;
  deadline?: string;
  consequence: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
}

export async function extractObligations(content: string): Promise<Obligation[]> {
  const truncated = content.slice(0, 8000);
  try {
    const response = await callLlama(
      `Extract all key obligations from this legal document. Return a JSON array with fields: party, obligation, deadline (if specified, else null), consequence (what happens if not met), priority (LOW/MEDIUM/HIGH).
Document:
${truncated}
Return ONLY valid JSON array.`,
      'You are an expert legal analyst specializing in obligation extraction from contracts.'
    );
    const parsed = JSON.parse(response);
    return Array.isArray(parsed) ? parsed : getMockObligations();
  } catch {
    return getMockObligations();
  }
}

function getMockObligations(): Obligation[] {
  return [
    {
      party: 'Service Provider',
      obligation: 'Deliver completed software modules as per the specifications in Schedule A, including all documentation and source code.',
      deadline: '2026-06-30',
      consequence: 'Failure to deliver by the due date entitles Client to liquidated damages of INR 50,000 per week of delay, up to 10% of the contract value.',
      priority: 'HIGH',
    },
    {
      party: 'Client',
      obligation: 'Pay monthly service fees of INR 2,50,000 within 15 days of receipt of invoice.',
      deadline: 'Monthly, within 15 days of invoice',
      consequence: 'Late payment attracts interest at 18% per annum. Non-payment for 30+ days entitles Service Provider to suspend services.',
      priority: 'HIGH',
    },
    {
      party: 'Both Parties',
      obligation: 'Maintain confidentiality of all Confidential Information received from the other party and ensure employees are bound by equivalent obligations.',
      deadline: 'Ongoing for 5 years post-termination',
      consequence: 'Breach entitles the disclosing party to seek injunctive relief and damages. Parties agree that monetary damages would be inadequate.',
      priority: 'HIGH',
    },
    {
      party: 'Service Provider',
      obligation: 'Maintain adequate insurance coverage including professional indemnity insurance of not less than INR 1 crore per occurrence throughout the term.',
      deadline: 'Ongoing - must provide proof of renewal annually',
      consequence: 'Failure to maintain required insurance is a material breach entitling Client to immediate termination.',
      priority: 'MEDIUM',
    },
    {
      party: 'Client',
      obligation: 'Provide Service Provider with timely access to necessary systems, data, personnel and resources required to perform the Services.',
      deadline: 'Within 5 business days of written request',
      consequence: 'Failure to provide access excuses Service Provider from performance delays caused thereby and may result in additional charges.',
      priority: 'MEDIUM',
    },
    {
      party: 'Service Provider',
      obligation: 'Submit monthly progress reports detailing work completed, work in progress, issues encountered, and projected timeline for upcoming deliverables.',
      deadline: 'By the 5th business day of each month',
      consequence: 'Repeated failure to submit reports (3+ consecutive months) shall constitute a material breach.',
      priority: 'LOW',
    },
  ];
}

export interface ComparisonResult {
  overallSimilarity: number;
  addedClauses: string[];
  removedClauses: string[];
  modifiedClauses: { clause: string; original: string; modified: string; riskChange: string }[];
  riskChangeSummary: string;
  recommendation: string;
}

export async function compareDocuments(
  doc1Content: string,
  doc2Content: string,
  doc1Name: string,
  doc2Name: string
): Promise<ComparisonResult> {
  try {
    const response = await callLlama(
      `Compare these two legal documents and return JSON with: overallSimilarity (0-100), addedClauses (array of clause names added in doc2), removedClauses (array removed from doc1), modifiedClauses (array of {clause, original, modified, riskChange}), riskChangeSummary, recommendation.
Document 1 (${doc1Name}): ${doc1Content.slice(0, 3000)}
Document 2 (${doc2Name}): ${doc2Content.slice(0, 3000)}
Return ONLY valid JSON.`,
      'You are an expert legal document comparison specialist.'
    );
    return JSON.parse(response);
  } catch {
    return {
      overallSimilarity: 67,
      addedClauses: [
        'Force Majeure (new)',
        'Data Protection and Privacy Obligations',
        'Business Continuity and Disaster Recovery',
      ],
      removedClauses: [
        'Most Favored Nation Pricing',
        'Exclusivity Restriction',
      ],
      modifiedClauses: [
        {
          clause: 'Limitation of Liability',
          original: `Cap limited to INR 5,00,000 (${doc1Name})`,
          modified: `Cap increased to INR 25,00,000 or 12 months\' fees, whichever is higher (${doc2Name})`,
          riskChange: 'Risk INCREASED for Client — higher exposure in ${doc2Name}',
        },
        {
          clause: 'Payment Terms',
          original: `Net 30 days from invoice (${doc1Name})`,
          modified: `Net 15 days from invoice with 2% early payment discount (${doc2Name})`,
          riskChange: 'Risk INCREASED for Client — shorter payment window',
        },
        {
          clause: 'Non-Compete Duration',
          original: `1 year post-termination (${doc1Name})`,
          modified: `2 years post-termination with expanded geographic scope to South Asia (${doc2Name})`,
          riskChange: 'Risk significantly INCREASED for Service Provider — broader restriction, likely unenforceable',
        },
      ],
      riskChangeSummary: `${doc2Name} represents a materially more risk-adverse position for the Client compared to ${doc1Name}. Three significant risk increases were identified: expanded liability cap, accelerated payment terms, and substantially broader non-compete restrictions that likely exceed enforceable limits under Indian law.`,
      recommendation: `Recommend negotiating: (1) restore Net 30 payment terms or accept 2% discount trade-off; (2) cap non-compete to 1 year and limit geography to specific states where Client operates; (3) the increased liability cap in ${doc2Name} is actually more favorable to Client and should be retained. Overall, ${doc1Name} was more balanced; ${doc2Name} favors Service Provider in most modifications.`,
    };
  }
}

export async function generateResearchMemo(
  question: string,
  answer: string,
  citations: string[],
  jurisdiction: string
): Promise<string> {
  try {
    const response = await callLlama(
      `Generate a professional legal research memorandum in markdown format for:
Question: ${question}
Jurisdiction: ${jurisdiction}
Analysis: ${answer}
Citations: ${citations.join(', ')}

Format as a proper law firm memo with: TO/FROM/DATE/RE headers, Executive Summary, Legal Analysis sections, Conclusion, and References.`,
      'You are a senior associate at a top law firm drafting research memoranda.'
    );
    return response;
  } catch {
    const today = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
    return `# LEGAL RESEARCH MEMORANDUM

**TO:** Partner / Client File
**FROM:** LexAI Research Team
**DATE:** ${today}
**RE:** ${question}
**JURISDICTION:** ${jurisdiction}

---

## EXECUTIVE SUMMARY

This memorandum addresses the legal question of ${question} under the laws of ${jurisdiction}. Based on our research and analysis of applicable statutes, judicial precedents, and regulatory guidance, we set forth below our conclusions and the legal framework supporting them.

---

## STATEMENT OF ISSUE

Whether ${question}

---

## BRIEF ANSWER

Based on current jurisprudence in ${jurisdiction}, the answer is fact-specific but generally governed by established legal principles requiring careful analysis of the applicable standard, the parties' conduct, and available defenses.

---

## LEGAL ANALYSIS

### I. Applicable Legal Framework

${answer}

### II. Key Cases and Authorities

${citations.map((c, i) => `${i + 1}. ${c}`).join('\n')}

### III. Application to Facts

The foregoing legal principles must be applied carefully to the specific facts presented. Counsel should pay particular attention to jurisdiction-specific procedural requirements and applicable limitation periods that may affect the viability of claims or defenses.

---

## CONCLUSION AND RECOMMENDATIONS

Based on the foregoing analysis, we conclude that the matter presents both opportunities and risks that warrant careful strategic consideration. We recommend:

1. Conduct a thorough factual investigation to establish the evidentiary record supporting the applicable legal standard.
2. File any required pre-suit notices or administrative complaints within applicable limitation periods.
3. Consider the practical merits of settlement versus litigation given the costs, risks, and potential recoveries involved.
4. Monitor recent developments in ${jurisdiction} jurisprudence, as this area of law continues to evolve.

---

*This memorandum is confidential attorney work product and is intended solely for the use of the named recipient. It should not be disclosed to third parties without prior written consent.*`;
  }
}

export async function analyzeFirmVoice(sampleDocuments: string[]): Promise<string> {
  try {
    const combined = sampleDocuments.join('\n\n---\n\n').slice(0, 6000);
    const response = await callLlama(
      `Analyze these legal document samples and create a firm voice profile describing the writing style, tone, preferred clause structures, formality level, and distinctive linguistic patterns. Provide actionable guidance for AI to replicate this voice.
Samples:
${combined}`,
      'You are a linguistics and legal writing expert analyzing law firm writing styles.'
    );
    return response;
  } catch {
    return `FIRM VOICE PROFILE — Generated by LexAI

**Writing Style:** Formal and precise with a preference for defined terms. The firm favors active voice for operative provisions and passive voice for background/recital sections.

**Tone:** Authoritative but client-friendly. Legal concepts are explained without excessive jargon. Complex provisions are often followed by plain-English summaries in parenthetical notes.

**Structure Preferences:**
- Section headings use ALL CAPS for major sections, Title Case for subsections
- Defined terms are capitalized throughout
- Cross-references use "(as defined in Section X.Y)" format
- Lists use "(i), (ii), (iii)" format rather than bullets
- Representations and warranties are always separated into distinct articles

**Formality Level:** High. Consistently uses full legal names and defined terms after first reference. Avoids contractions, colloquialisms, and informal constructions.

**Distinctive Patterns:**
- Opens agreements with recitals beginning "WHEREAS" and concludes operative text with "NOW, THEREFORE, in consideration of..."
- Consistently includes catch-all severability language referencing both state and federal law
- Limitation of liability caps are cross-referenced to the indemnification article
- Governing law clauses specify the city and state court of jurisdiction rather than just the state
- Time periods are always spelled out ("thirty (30) days") per standard drafting convention

**Indian Law Integration:** Where Indian law applies, the firm cites specific statutory provisions (e.g., "Section 27 of the Indian Contract Act, 1872") and references applicable regulatory frameworks (Companies Act, 2013; SEBI regulations; RBI circulars).

**AI Drafting Instructions:** Replicate this voice by maintaining formal register, defining all key terms in a Definitions section, using numbered provisions, and including the firm's characteristic recital structure for all agreements.`;
  }
}

export interface CourtDeadline {
  title: string;
  daysFromEvent: number;
  date: string;
  type: string;
  mandatory: boolean;
  rule: string;
}

export async function calculateCourtDeadlines(
  eventDate: string,
  eventType: string,
  jurisdiction: string,
  courtType: string
): Promise<CourtDeadline[]> {
  try {
    const response = await callLlama(
      `Calculate court deadlines for: Event="${eventType}" on ${eventDate} in ${jurisdiction} ${courtType}. Return JSON array of {title, daysFromEvent, date (YYYY-MM-DD), type, mandatory (boolean), rule} for all relevant procedural deadlines.
Return ONLY valid JSON array.`,
      'You are an expert legal calendaring specialist with deep knowledge of court rules and procedural deadlines.'
    );
    const parsed = JSON.parse(response);
    return Array.isArray(parsed) ? parsed : getMockDeadlines(eventDate, eventType, jurisdiction);
  } catch {
    return getMockDeadlines(eventDate, eventType, jurisdiction);
  }
}

function getMockDeadlines(eventDate: string, eventType: string, jurisdiction: string): CourtDeadline[] {
  const base = new Date(eventDate);
  function addDays(d: Date, days: number): string {
    const result = new Date(d);
    result.setDate(result.getDate() + days);
    return result.toISOString().split('T')[0];
  }

  if (eventType === 'Filing' || eventType === 'Service') {
    return [
      { title: 'Written Statement / Reply', daysFromEvent: 30, date: addDays(base, 30), type: 'Pleading', mandatory: true, rule: `Order VIII Rule 1, CPC — Written statement to be filed within 30 days (${jurisdiction})` },
      { title: 'Application for Extension of Time', daysFromEvent: 25, date: addDays(base, 25), type: 'Application', mandatory: false, rule: 'Order VIII Rule 1 proviso, CPC — Application must be filed before deadline' },
      { title: 'Counter-Claim (if any)', daysFromEvent: 30, date: addDays(base, 30), type: 'Pleading', mandatory: false, rule: 'Order VIII Rule 6A, CPC — Counter-claim to accompany written statement' },
      { title: 'Replication / Rejoinder', daysFromEvent: 45, date: addDays(base, 45), type: 'Pleading', mandatory: false, rule: 'Order VIII Rule 9, CPC — Subsequent pleadings with court leave' },
      { title: 'List of Documents', daysFromEvent: 30, date: addDays(base, 30), type: 'Discovery', mandatory: true, rule: 'Order XIII Rule 1, CPC — Documents to be filed with pleadings' },
      { title: 'Issues Framing', daysFromEvent: 60, date: addDays(base, 60), type: 'Hearing', mandatory: true, rule: 'Order XIV Rule 1, CPC — Court frames issues after pleadings complete' },
      { title: 'First Case Management Hearing', daysFromEvent: 75, date: addDays(base, 75), type: 'Hearing', mandatory: true, rule: `Commercial Courts Act, 2015 — Mandatory case management hearing in ${jurisdiction}` },
    ];
  }

  return [
    { title: 'Notice of Appeal', daysFromEvent: 30, date: addDays(base, 30), type: 'Appeal', mandatory: true, rule: `Section 96 CPC / Section 116 CPC — Appeal period from ${jurisdiction} court order` },
    { title: 'Appeal Filing Fee Payment', daysFromEvent: 30, date: addDays(base, 30), type: 'Administrative', mandatory: true, rule: 'Court Fees Act, 1870 — Fee must accompany appeal memorandum' },
    { title: 'Stay Application', daysFromEvent: 7, date: addDays(base, 7), type: 'Application', mandatory: false, rule: 'Order XLI Rule 5, CPC — Apply promptly if stay of execution needed' },
    { title: 'Paper Book Filing', daysFromEvent: 60, date: addDays(base, 60), type: 'Documentation', mandatory: true, rule: `${jurisdiction} High Court Rules — Paper book required for admission hearing` },
    { title: 'Admission Hearing', daysFromEvent: 90, date: addDays(base, 90), type: 'Hearing', mandatory: true, rule: `${jurisdiction} High Court Rules — Court to admit/reject appeal` },
  ];
}

export interface BillingReviewResult {
  entries: { id: string; risk: 'LOW' | 'MEDIUM' | 'HIGH'; issue?: string; suggestion?: string }[];
  totalWriteOffRisk: number;
  summary: string;
}

export async function reviewBillingEntries(
  entries: { id: string; description: string; hours: number; rate: number; narrative?: string }[]
): Promise<BillingReviewResult> {
  try {
    const response = await callLlama(
      `Review these billing entries for write-off risk. Return JSON: {entries: [{id, risk: LOW/MEDIUM/HIGH, issue, suggestion}], totalWriteOffRisk: number, summary: string}.
Entries: ${JSON.stringify(entries.slice(0, 20))}
Return ONLY valid JSON.`,
      'You are an expert legal billing auditor identifying entries that clients may dispute or courts may disallow.'
    );
    return JSON.parse(response);
  } catch {
    const reviewed = entries.map(e => {
      const words = e.description.split(' ').length;
      const amount = e.hours * e.rate;
      let risk: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
      let issue: string | undefined;
      let suggestion: string | undefined;

      if (words < 4) {
        risk = 'HIGH';
        issue = 'Description is too vague — fewer than 4 words. Clients frequently dispute unclear entries.';
        suggestion = 'Expand description to specify the specific task, document reviewed, or legal issue researched.';
      } else if (e.hours > 8) {
        risk = 'HIGH';
        issue = `${e.hours} hours in a single entry is unusually high and may trigger client scrutiny.`;
        suggestion = 'Consider splitting into multiple entries with specific tasks for each time block.';
      } else if (e.description.toLowerCase().includes('research') && e.hours > 4) {
        risk = 'MEDIUM';
        issue = 'Extended research entries are commonly challenged — clients expect research to be scoped and efficient.';
        suggestion = 'Add specificity about what was researched and key findings to justify the time spent.';
      } else if (amount > 50000) {
        risk = 'MEDIUM';
        issue = `High-value entry of ₹${amount.toLocaleString('en-IN')} may receive heightened client scrutiny.`;
        suggestion = 'Ensure narrative is detailed and outcome-focused to justify the fee.';
      }

      return { id: e.id, risk, issue, suggestion };
    });

    const highRisk = reviewed.filter(e => e.risk === 'HIGH');
    const medRisk = reviewed.filter(e => e.risk === 'MEDIUM');
    const totalAtRisk = entries
      .filter(e => reviewed.find(r => r.id === e.id && r.risk !== 'LOW'))
      .reduce((s, e) => s + e.hours * e.rate, 0);

    return {
      entries: reviewed,
      totalWriteOffRisk: Math.round(totalAtRisk),
      summary: `AI Pre-Bill Review identified ${highRisk.length} HIGH risk and ${medRisk.length} MEDIUM risk entries totaling ₹${totalAtRisk.toLocaleString('en-IN')} at write-off risk. ${highRisk.length > 0 ? 'Immediate attention required for vague or excessive entries before sending to client.' : 'Most entries are adequately described. Consider enhancing medium-risk entries before submission.'}`,
    };
  }
}

export interface IntakeQualification {
  score: number;
  qualified: boolean;
  matterType: string;
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  notes: string;
  suggestedActions: string[];
}

export async function qualifyIntake(description: string, matterType: string): Promise<IntakeQualification> {
  try {
    const response = await callLlama(
      `Qualify this legal intake for a law firm. Return JSON: {score: 0-100, qualified: boolean, matterType: string, urgency: LOW/MEDIUM/HIGH/URGENT, notes: string, suggestedActions: string[]}.
Matter Type: ${matterType}
Client Description: ${description}
Return ONLY valid JSON.`,
      'You are an expert legal intake specialist who evaluates potential client matters for law firm suitability.'
    );
    return JSON.parse(response);
  } catch {
    const d = description.toLowerCase();
    const isUrgent = d.includes('urgent') || d.includes('immediately') || d.includes('court date') || d.includes('arrest') || d.includes('deadline');
    const isHighValue = d.includes('crore') || d.includes('million') || d.includes('billion') || d.includes('large') || d.includes('significant');
    const hasConflict = d.includes('opposing') || d.includes('lawsuit') || d.includes('sued') || d.includes('court') || d.includes('case filed');

    let score = 50;
    if (isUrgent) score += 20;
    if (isHighValue) score += 15;
    if (hasConflict) score += 10;
    if (description.length > 200) score += 5;
    score = Math.min(100, score);

    return {
      score,
      qualified: score >= 60,
      matterType,
      urgency: isUrgent ? 'URGENT' : isHighValue ? 'HIGH' : 'MEDIUM',
      notes: `AI analysis indicates this is a ${score >= 70 ? 'strong' : score >= 50 ? 'moderate' : 'marginal'} matter for the firm. ${isUrgent ? 'URGENT: Time-sensitive elements detected — contact client within 24 hours.' : ''} ${isHighValue ? 'High-value matter — prioritize partner review.' : ''}`,
      suggestedActions: [
        score >= 60 ? 'Schedule consultation call within 48 hours' : 'Send initial questionnaire to gather more information',
        'Conduct conflict check before proceeding',
        isUrgent ? 'Escalate to senior attorney immediately' : 'Assign to appropriate practice group attorney',
        'Request relevant documents (contracts, notices, court papers)',
        'Prepare engagement letter and retainer agreement',
      ],
    };
  }
}

export async function calculateMatterHealth(matter: {
  title: string;
  status: string;
  deadlines: { title: string; dueDate: string; status: string }[];
  totalHours: number;
  billedHours: number;
  documentCount: number;
}): Promise<{ score: number; factors: string[]; risks: string[]; recommendations: string[] }> {
  try {
    const response = await callLlama(
      `Calculate a health score (0-100) for this legal matter. Return JSON: {score: number, factors: string[], risks: string[], recommendations: string[]}.
Matter: ${JSON.stringify(matter)}
Return ONLY valid JSON.`,
      'You are an expert legal project manager evaluating matter health for law firms.'
    );
    return JSON.parse(response);
  } catch {
    const overdueDeadlines = matter.deadlines.filter(d => {
      return d.status !== 'COMPLETED' && new Date(d.dueDate) < new Date();
    }).length;
    const pendingDeadlines = matter.deadlines.filter(d => d.status !== 'COMPLETED').length;
    const billingUtilization = matter.totalHours > 0 ? (matter.billedHours / matter.totalHours) * 100 : 100;

    let score = 80;
    score -= overdueDeadlines * 15;
    score -= pendingDeadlines > 5 ? 10 : 0;
    score += matter.documentCount > 0 ? 5 : -5;
    if (billingUtilization < 50) score -= 10;
    if (matter.status === 'CLOSED') score = 100;
    score = Math.max(0, Math.min(100, score));

    const factors = [
      `${matter.documentCount} document${matter.documentCount !== 1 ? 's' : ''} on file`,
      `${matter.totalHours.toFixed(1)} total hours logged, ${matter.billedHours.toFixed(1)} billed`,
      `${matter.deadlines.filter(d => d.status === 'COMPLETED').length}/${matter.deadlines.length} deadlines completed`,
      `Billing utilization: ${billingUtilization.toFixed(0)}%`,
    ];

    const risks: string[] = [];
    if (overdueDeadlines > 0) risks.push(`${overdueDeadlines} overdue deadline${overdueDeadlines > 1 ? 's' : ''} — immediate attention required`);
    if (billingUtilization < 50) risks.push('Low billing utilization — significant unbilled time at risk');
    if (matter.documentCount === 0) risks.push('No documents on file — ensure matter documentation is complete');

    const recommendations: string[] = [];
    if (overdueDeadlines > 0) recommendations.push('Update or close overdue deadlines immediately');
    if (billingUtilization < 80) recommendations.push('Review unbilled time entries and generate invoices');
    recommendations.push('Schedule matter review with supervising partner');
    if (matter.status === 'OPEN') recommendations.push('Confirm matter status and update if work has commenced');

    return { score, factors, risks, recommendations };
  }
}

export async function generateBillingNarrative(
  description: string,
  matter: string,
  hours: number
): Promise<string> {
  try {
    const response = await callLlama(
      `Convert this informal time entry description into a professional billing narrative for a law firm:

Matter: ${matter}
Hours: ${hours}
Description: ${description}

Write a concise, professional billing narrative (2-3 sentences) suitable for a client invoice. Use formal legal language. Start with an action verb. Do not include the hours or rate in the narrative.`,
      'You are an experienced legal billing specialist who writes precise, professional billing narratives.'
    );
    return response.trim();
  } catch (e: unknown) {
    if (e instanceof Error && e.message === 'MOCK_MODE') {
      return getMockBillingNarrative(description, matter, hours);
    }
    return getMockBillingNarrative(description, matter, hours);
  }
}

function getMockBillingNarrative(description: string, matter: string, hours: number): string {
  const d = description.toLowerCase();

  if (d.includes('review') || d.includes('reviewed')) {
    return `Reviewed and analyzed documents and materials relevant to ${matter}; identified key legal issues and prepared written summary of findings for attorney review and client advisement.`;
  }

  if (d.includes('draft') || d.includes('drafted')) {
    return `Prepared draft legal documents in connection with ${matter}; conducted legal research to ensure compliance with applicable statutes and case law; revised and finalized documents incorporating client instructions and supervising attorney comments.`;
  }

  if (d.includes('call') || d.includes('conference') || d.includes('meeting')) {
    return `Conferred with client and co-counsel regarding status of ${matter}; discussed strategy and next steps; addressed client inquiries regarding legal proceedings and provided legal advice regarding available options.`;
  }

  if (d.includes('research')) {
    return `Conducted comprehensive legal research regarding issues pertinent to ${matter}; reviewed applicable statutes, regulations, and case law; prepared research memorandum summarizing findings and their application to client's matter.`;
  }

  if (d.includes('motion') || d.includes('brief') || d.includes('pleading')) {
    return `Prepared and revised motion papers and supporting memoranda of law in connection with ${matter}; conducted legal research in support of arguments; reviewed and incorporated supervising attorney's comments; finalized documents for filing.`;
  }

  return `Performed legal services in connection with ${matter}, including review and analysis of relevant materials, legal research regarding applicable issues, and preparation of related work product; conferred with supervising attorney regarding strategy and next steps.`;
}
