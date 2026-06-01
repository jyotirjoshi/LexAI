LexAI at the first RFP screening.

1.1 Conflict of Interest Checking
What it is: Before a firm takes on a new client or matter, they must search their entire database for any conflict — an existing client on the opposing side, a related company, a former client, a firm partner who has a personal connection.
Why it is a deal-breaker: In the UK, the SRA Code of Conduct (Rules 6.1–6.5) makes this a regulatory obligation. In the US, ABA Model Rules 1.7, 1.9, and 1.10 govern conflicts. Failing to check is an ethics violation that can cost a firm its license.
What you need to build:
app/api/conflicts/check/route.ts — POST endpoint that accepts { newClientName, opposingParty, relatedEntities[], matterDescription } and searches across all existing Client, Matter, Intake, and TimeEntry records using fuzzy matching (Levenshtein distance or trigram similarity via PostgreSQL pg_trgm). Return a structured ConflictResult[] with severity levels: CLEAR, POTENTIAL, CONFLICT.
app/(dashboard)/conflicts/page.tsx — Conflict check UI. Input form for new client name, related parties, opposing party. Show results immediately with color-coded severity. Allow saving the conflict check to the matter as a timestamped record (audit trail). Add a "Conflict Waiver" upload if the parties consent.
prisma/schema.prisma — Add ConflictCheck model: { id, firmId, matterId?, checkedAt, checkedBy, inputData, result, cleared, waiverDocument }.
Open-source to integrate: Use PostgreSQL's built-in pg_trgm extension (already available in Supabase) for fuzzy name matching. Enable with CREATE EXTENSION pg_trgm; and query with similarity(name, $1) > 0.4.

1.2 Secure Client Portal
What it is: A branded web interface where clients can log in, view their matter status, download documents, send secure messages, approve invoices, and e-sign documents — without using email.
Why it is a deal-breaker: Studies show firms with client portals reduce email volume by 90% and phone calls by 30%. Every major competitor (Clio, MyCase, CosmoLex) has one. UK clients specifically expect this after GDPR made unencrypted email legally risky for sharing legal documents.
What you need to build:
app/(portal)/layout.tsx — Separate layout for the client-facing portal. Different branding than the firm dashboard. No sidebar navigation — minimal, clean interface. Authentication via magic link (send a time-limited token to client email, no password required).
app/(portal)/[token]/page.tsx — Client portal home. Show matter status, upcoming deadlines (non-confidential), messages, and documents shared by the firm.
app/api/portal/auth/route.ts — Generate and validate portal access tokens. Store in a PortalToken table: { id, clientId, matterId, token, expiresAt, usedAt }. Tokens expire in 7 days and are single-use for login (then issue a session cookie).
app/api/portal/messages/route.ts — Secure messaging between attorney and client. Messages stored encrypted in DB. Never transmitted via email body — only a notification "You have a new message" goes to email with a portal link.
app/api/portal/documents/share/route.ts — Firm attorney marks a document as "shared with client". It becomes visible in the portal. Track all views with timestamp for audit log.
components/portal/PortalMessenger.tsx — Chat interface similar to the document Q&A chat already in the codebase, but for attorney-client communication.
Open-source to integrate: Use nodemailer (already available) for magic link emails. For real-time messaging, integrate Ably (free tier: 200 concurrent connections) or use Supabase Realtime (already in your stack — Supabase has built-in WebSocket channels that work with your existing @supabase/client).

1.3 Trust Accounting / IOLTA Compliance
What it is: Separate ledgers for client money (money held in trust before it is earned) versus the firm's own operating account. This is legally mandated in every jurisdiction.
Why it is a deal-breaker: SRA Accounts Rules 2019 (UK), IOLTA rules (US), and equivalent rules in every EU jurisdiction require firms to maintain completely separate ledgers for client funds. Any software that mixes these or handles billing without trust accounting will be rejected by medium and large firms.
What you need to build:
prisma/schema.prisma — Add TrustAccount model: { id, firmId, clientId, matterId, balance, currency, createdAt }. Add TrustTransaction model: { id, trustAccountId, type (DEPOSIT/WITHDRAWAL/TRANSFER/FEE_EARNED), amount, description, balanceBefore, balanceAfter, authorizedBy, createdAt }.
app/(dashboard)/trust/page.tsx — Trust accounting dashboard. Show all client trust accounts, balances, transaction history. Three-way reconciliation tool (bank statement vs. client ledgers vs. firm ledger). Export to CSV for accountant.
app/api/trust/route.ts — CRUD for trust transactions. Every write creates an immutable audit trail. No delete — only reversals. Validate that withdrawals never exceed the client's balance.
app/api/trust/reconcile/route.ts — Three-way reconciliation endpoint. Accepts bank statement import (CSV) and checks against ledger.
Note on open-source: For the UK specifically, look at Cashflow Manager patterns but build it yourself — the data model is straightforward and building it natively avoids a compliance gap where a third-party tool could have different audit standards.

1.4 E-Signature Integration
What it is: The ability to send documents for electronic signature directly from the platform, with a legally binding audit trail (timestamp, IP address, identity verification).
Why it is a deal-breaker: Every law firm sends contracts for signature daily. Without native e-signature, they need DocuSign ($45/user/month) on top of your platform, which destroys your value proposition.
What you need to build:
app/api/esignature/send/route.ts — Wrap the DocuSign API (free developer account, 1,000 free envelopes/month) or HelloSign/Dropbox Sign API (free tier: 3 signature requests/month per user). Send a document for signature, track status, store the completed signed document back in LexAI.
app/api/esignature/webhook/route.ts — Receive webhooks from the e-signature provider when a document is signed/declined/expired. Update document status in the DB.
components/documents/SignatureRequest.tsx — UI to add signature fields to a document and send to recipients. Show status badges on documents: PENDING_SIGNATURE, SIGNED, DECLINED.
Free/open-source alternative: Integrate Docuseal (MIT license, self-hostable, has a REST API). You can run it as a Docker container alongside your app. Docuseal is the best open-source e-signature tool and has a cloud option at $30/month for unlimited signatures. Repository: github.com/docusealco/docuseal.

1.5 Calendar Integration and Court Date Syncing
What it is: Two-way sync with Google Calendar and Microsoft Outlook/Teams. When a deadline is created in LexAI, it automatically appears in the attorney's personal calendar. When an attorney blocks time in their calendar, it appears as unavailable in LexAI.
Why it is a deal-breaker: Attorneys do not look at a second calendar. If your deadlines are not in their phone's calendar, they will miss them and blame your software.
What you need to build:
app/api/integrations/google-calendar/route.ts — OAuth2 flow to connect a user's Google Calendar. Store { userId, accessToken, refreshToken, calendarId }. When a Deadline is created, POST to Google Calendar API. When a deadline is updated or deleted, sync the change.
app/api/integrations/outlook/route.ts — Same for Microsoft Graph API (Outlook/Teams). Microsoft offers a free tier for up to 500,000 API calls/month.
app/api/webhooks/google-calendar/route.ts — Receive Google Calendar push notifications when the attorney modifies an event synced from LexAI (e.g., they change the time). Reflect that change back in LexAI.
components/integrations/CalendarConnect.tsx — Settings page UI showing connected calendars, sync status, and disconnect button.
Open-source to integrate: Use googleapis npm package (free, official Google client) and @microsoft/microsoft-graph-client (free, official Microsoft client).

1.6 Full-Text Document Search with Version Control
What it is: Search across all uploaded documents' full text in milliseconds. Version control: when a document is revised, keep all previous versions with diff view.
Why it is a deal-breaker: iManage and NetDocuments (the enterprise standard) are built around this. Large UK firms (Magic Circle, Silver Circle) will not move without it.
What you need to build:
app/api/documents/search/route.ts — Full-text search using PostgreSQL tsvector + tsquery. Already have the content field in Document — just add a generated column: ALTER TABLE "Document" ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(content, '') || ' ' || coalesce("originalName", ''))) STORED; and create a GIN index.
prisma/schema.prisma — Add DocumentVersion model: { id, documentId, versionNumber, content, filename, size, uploadedBy, createdAt, changeNote }. When a new version of a document is uploaded (same matter + similar name), create a version record instead of a new document.
components/documents/VersionHistory.tsx — Show version timeline in the document detail page. Diff view between versions (highlight added/removed text). Restore to previous version.
Open-source to integrate: Use diff npm package for text diffing. PostgreSQL full-text search is already available in your Supabase instance — no additional service needed.

1.7 Legal Accounting and Financial Reports
What it is: P&L reports, accounts receivable aging, matter profitability reports, WIP (work in progress) reports, billing realization rates, and export to accounting software (Xero, QuickBooks, Sage).
Why it is a deal-breaker: UK firms use Xero or Sage. US firms use QuickBooks. Your analytics page is good for KPIs but does not produce the financial reports that partners and practice group heads need.
What you need to build:
app/(dashboard)/accounting/page.tsx — Financial reports hub. Tabs: Accounts Receivable Aging, Matter Profitability, WIP Report, Realization Rate by Attorney.
app/api/accounting/reports/route.ts — Aggregation queries for each report type. Matter profitability = revenue minus estimated cost (hours × blended rate). Realization = billed ÷ worked hours × 100.
app/api/accounting/export/xero/route.ts — Xero API integration (free Xero Developer account). Export invoices as Xero-formatted XML/JSON. Map LexAI invoice fields to Xero chart of accounts.
app/api/accounting/export/quickbooks/route.ts — QuickBooks Online API (free sandbox). Same mapping for US clients.
Open-source to integrate: xero-node (official Xero SDK, free). node-quickbooks (QuickBooks SDK, free MIT license). Both have excellent documentation.
2.1 AI-Powered Predictive Case Outcome Analysis
What it is: Based on the matter type, jurisdiction, opposing party, judge (for litigation), and similar historical cases, give the attorney a probability estimate of winning, a likely damages range, and settlement recommendation.
What you need to build:
app/(dashboard)/matters/[id]/prediction/page.tsx — New tab in matter detail: "Case Intelligence". Shows win probability gauge, comparable cases, settlement recommendation, judge profile (if litigation).
app/api/matters/[id]/predict/route.ts — Call Claude with a structured prompt: matter type, jurisdiction, key facts, opposing counsel (if known), and any uploaded pleadings. Ask for: probability of success (0-100), confidence level, comparable precedent cases, strategic recommendations.
lib/case-prediction.ts — Prompt engineering for case prediction. Key: be honest about uncertainty. Frame outputs as "based on comparable cases" not "you will win." Add a prominent disclaimer that this is AI analysis, not legal advice.

2.2 Automated Workflow Templates (No-Code)
What it is: A drag-and-drop workflow builder where a partner can create a template for a common matter type (e.g., "Residential Conveyancing" or "Employment Tribunal"). The template auto-creates deadlines, assigns tasks to team members, and sets billing targets when a new matter of that type is opened.
What you need to build:
prisma/schema.prisma — Add WorkflowTemplate model: { id, firmId, name, matterType, steps: WorkflowStep[] }. Add WorkflowStep: { id, templateId, title, description, daysFromStart, assignRole, taskType, dependsOnStep }.
app/(dashboard)/workflows/page.tsx — Template library. Create, edit, and publish workflow templates. Preview timeline view.
app/(dashboard)/workflows/[id]/builder/page.tsx — Visual drag-and-drop builder. Each step is a card with: title, due offset (e.g., "+5 days from matter open"), responsible role, task type (deadline/document/billing/research).
app/api/matters/route.ts — Modify matter creation: if a workflow template is selected, auto-generate all deadlines and tasks from the template.
Open-source to integrate: react-beautiful-dnd or @dnd-kit/core for drag-and-drop. Both are MIT licensed.

2.3 Matter Communication Hub (Email Threading)
What it is: Capture all emails related to a matter in one place. Attorneys forward emails to a matter-specific email address (e.g., matter-123@firm.lexai.app) and they are automatically stored, indexed, and searchable.
What you need to build:
app/api/inbound-email/route.ts — Webhook receiver for inbound emails. Use Postmark or SendGrid Inbound Parse (both have free tiers). Parse the email, extract attachments, match to a matter by the address prefix, store in a new Communication table.
prisma/schema.prisma — Add Communication model: { id, matterId, direction (INBOUND/OUTBOUND/INTERNAL), subject, body, from, to, cc, attachments[], sentAt, importedAt }.
app/(dashboard)/matters/[id]/communications/page.tsx — New tab in matter detail: "Communications". Email thread view grouped by subject. Upload email (.eml file) manually. Search across all communications.
Open-source to integrate: mailparser npm package (MIT license) for parsing .eml files and raw email MIME. Use Postmark's free inbound email webhook (25,000 emails/month free).

2.4 Legal Forms Autofill and Court Filing Templates
What it is: Pre-built templates for common court forms (UK: N1 Claim Form, N244 Application, ET1 Employment Tribunal; US: federal civil cover sheet, state-specific forms) that auto-populate from matter data.
What you need to build:
app/(dashboard)/forms/page.tsx — Form library. Browse available court forms by jurisdiction. Filter by matter type. Generate a filled form.
app/api/forms/generate/route.ts — Use pdf-lib (MIT license) to fill PDF form fields programmatically. Map matter data fields (clientName, jurisdiction, description) to PDF form fields.
lib/form-templates/ — Directory of court form metadata: { formId, name, jurisdiction, fields: { pdfFieldName, lexaiField }[] }.
Open-source to integrate: pdf-lib (MIT license, best PDF manipulation library in Node.js). Already have PDF handling in your codebase — this extends it.

2.5 Multi-Currency and Multi-Jurisdiction Billing
What it is: For UK firms billing European clients in EUR, or US firms with international matters, the ability to invoice in different currencies with automatic exchange rate conversion and VAT/GST handling.
What you need to build:
app/api/billing/invoice/route.ts — Extend invoice creation to accept currency field. Add vatRate and vatAmount fields. Auto-calculate based on the client's country (UK: 20% VAT, EU: variable by country with reverse charge rules, US: no sales tax on legal services in most states).
lib/currency.ts — Currency conversion using the ExchangeRate-API (free tier: 1,500 calls/month). Cache daily rates in Redis or a simple DB table.
components/billing/InvoiceTemplate.tsx — Styled PDF invoice template using @react-pdf/renderer (MIT license). Generate professional PDF invoices with firm logo, matter details, line items, VAT breakdown, payment terms, and bank details. This is the PDF clients receive.
Open-source to integrate: @react-pdf/renderer (MIT license, excellent for generating PDF invoices). currency.js (MIT license, for precise currency arithmetic without floating point errors).

2.6 Compliance and Regulatory Monitoring
What it is: Automated monitoring for regulatory changes that affect the firm's practice areas. If a new regulation is passed that affects a client's matter, the system flags it.
What you need to build:
app/(dashboard)/compliance/page.tsx — Compliance dashboard. Shows: (1) GDPR data retention alerts — documents older than the retention period set on the matter, (2) SRA deadline alerts for UK firms (annual returns, PII renewal reminders), (3) Regulatory news feed filtered by practice area.
app/api/compliance/retention/route.ts — Scan documents for matters marked as closed more than X years ago (configurable by matter type, defaulting to UK/EU/US standard retention periods). Flag for review or auto-deletion.
app/api/compliance/news/route.ts — Pull from free legal news APIs (LexisNexis has a free developer tier; alternatively use RSS feeds from legislation.gov.uk and federalregister.gov). Filter by the firm's practice areas stored in the firm profile.

2.7 Client Onboarding with KYC/AML Checks
What it is: Know Your Customer (KYC) and Anti-Money Laundering (AML) checks are legally required in the UK (Money Laundering Regulations 2017) and increasingly in the US and EU before a law firm can take on a client. Automating this saves hours per matter.
What you need to build:
app/(dashboard)/intake/[id]/kyc/page.tsx — KYC check workflow integrated into the intake process. Steps: ID document upload, sanctions list check, PEP (Politically Exposed Person) check, source of funds declaration.
app/api/kyc/check/route.ts — Integrate with Comply Advantage API (has a free developer tier) or OpenSanctions (completely free, open-source database of sanctions lists). Check client name against OFAC (US), HM Treasury (UK), and EU sanctions lists.
prisma/schema.prisma — Add KYCRecord model: { id, clientId, checkedAt, checkedBy, sanctionsResult, pepResult, idVerified, sourceFundsDeclaration, overallStatus, notes }.
Open-source to integrate: OpenSanctions (opensanctions.org) provides a free, regularly updated database of sanctioned individuals and entities. You can download the full dataset and run checks locally without API costs. Use their Python API or download the CSV/JSON dataset.
3.1 UK-Specific Requirements
SRA Accounts Rules Compliance: Add a legalAccountingCompliant flag to the firm settings. When enabled, enforce separation of client and office money in all billing workflows. Add an annual client account reconciliation report.
Solicitor ID Numbers: Add sraNUmber field to user profiles. Display on invoices and correspondence templates (required by SRA).
Legal Aid Billing: Add a "Legal Aid" matter type with CLA (Civil Legal Aid) billing codes. Generate CLA report formats. This opens a huge market segment that private software ignores.
Data Retention: The SRA recommends 6 years post-matter for most files. Add configurable retention policies per matter type in firm settings. Flag documents for review when retention period approaches.
3.2 GDPR / UK GDPR Compliance Features
app/(dashboard)/settings/data-privacy/page.tsx — Data privacy control center: (1) "Right to Erasure" tool — anonymize a former client's data while retaining matter records for compliance, (2) Data export — download everything stored about a client (Subject Access Request), (3) Processing log — audit log of all AI processing performed on client data (required under GDPR Article 30), (4) Retention schedule — set and enforce document retention periods by matter type.
app/api/gdpr/erasure/route.ts — Anonymize personal data: replace client name with "ANONYMIZED-[ID]", delete contact details, redact from document content. Keep matter structure for billing audit purposes.
app/api/gdpr/export/route.ts — Generate a complete data export for a Subject Access Request.
3.3 US-Specific Requirements
IOLTA Trust Accounting: Already mentioned in Part 1. Add state-specific IOLTA rules (each US state has different requirements for interest disposition).
Bar Number Display: Add barNumber and barState fields to user profiles.
ABA Billing Ethics: The AI billing review feature you already have is excellent for this. Enhance it with ABA Opinion 619 compliance check (AI-generated billing narratives must be attorney-reviewed before sending).
4.1 Multi-Factor Authentication (MFA)
Required by: SRA guidance 2025, ABA Cybersecurity Model Rules, most firm IT policies.
What you need to build:
app/api/auth/mfa/setup/route.ts — TOTP (Time-based One-Time Password) setup. Generate a QR code using otplib (MIT license). Store the encrypted TOTP secret.
app/api/auth/mfa/verify/route.ts — Verify TOTP codes on login. Add mfaEnabled and mfaSecret fields to the User model.
components/auth/MFASetup.tsx — Setup wizard: scan QR code with Google Authenticator or Authy, enter 6-digit code to confirm. Show backup codes.
Open-source to integrate: otplib (MIT license) for TOTP generation and verification.
4.2 Audit Logs
What you need to build:
prisma/schema.prisma — Add AuditLog model: { id, firmId, userId, action, entityType, entityId, before, after, ipAddress, userAgent, createdAt }.
lib/audit.ts — Middleware function logAction(userId, action, entity) called on every significant write operation (document upload, matter status change, billing entry, etc.).
app/(dashboard)/settings/audit-log/page.tsx — Searchable, filterable audit log for firm admins. Export to CSV. Required for SRA inspections.
4.3 Role-Based Access Control (RBAC)
Your current role system (ADMIN, ATTORNEY, etc.) is too coarse. Enterprise firms need: Partners can see all matters. Associates can only see their own assigned matters. Paralegals can view but not bill. Clients can only see their own matters via portal.
What you need to build:
lib/permissions.ts — Permission matrix: canViewMatter(user, matter), canEditBilling(user, entry), canAccessDocument(user, document). Check firmId match, role level, and assignedTo field.
Add middleware to all API routes that currently only check session !== null — they need to also check that the user has permission to access that specific resource.
4.4 Data Encryption at Rest
Add client-side encryption for the most sensitive fields (document content, communication bodies) before storing in the DB. Use the Web Crypto API on the server side.
lib/encryption.ts — encryptField(plaintext, key) and decryptField(ciphertext, key). Use AES-256-GCM. Store encrypted fields in the DB; decrypt only when the authorized user requests them.

PART 5 — OPEN SOURCE INTEGRATIONS SUMMARY TABLE
FeatureOpen Source ToolLicenseWhyConflict checking fuzzy matchpg_trgm PostgreSQL extensionPostgreSQL License (free)Already in Supabase, just enableE-signaturesDocusealMITSelf-hostable, unlimited sigsPDF form fillingpdf-libMITBest Node.js PDF libraryPDF invoice generation@react-pdf/rendererMITReact components → PDFDrag-and-drop workflows@dnd-kit/coreMITModern, accessibleEmail parsingmailparserMITParse .eml filesMFA / TOTPotplibMITTOTP generationCurrency arithmeticcurrency.jsMITNo floating point errorsText diffingdiffBSDDocument version comparisonSanctions screeningOpenSanctions datasetODC-BYFree AML/KYC listsCalendar syncgoogleapis npmApache 2.0Official Google Calendar SDKOutlook sync@microsoft/microsoft-graph-clientMITOfficial MS Graph SDKXero accounting exportxero-nodeMITOfficial Xero SDKQuickBooks exportnode-quickbooksMITQuickBooks Online SDKReal-time messagingSupabase RealtimeApache 2.0Already in your stackInbound emailmailparser + Postmark webhooksMIT + Free tier25k emails/month free

PART 6 — IMPROVEMENTS TO EXISTING FEATURES

6.1 Billing — UTBMS / Task Codes
Your LEDES export is a good start, but US enterprise clients require UTBMS (Uniform Task-Based Management System) task codes and activity codes on every time entry. Add a taskCode field (L110, L120, L210, etc.) and activityCode (A101, A102, etc.) to the TimeEntry model. Show a searchable dropdown in the time logger form.
6.2 Research — Jurisdiction Coverage
Your research feature defaults to US/India jurisdictions. UK firms need: English & Welsh case law (BAILII is free and has an API), Scottish law, EU law (EUR-Lex is free), ECHR decisions. Add these to the JURISDICTIONS list and tune the research prompt to cite the correct legal databases for each jurisdiction.
Free resource: BAILII (British and Irish Legal Information Institute) at bailii.org has free access to all UK case law. Their search API is unofficial but usable.
6.3 Document Upload — OCR for Scanned PDFs
Your current PDF extractor only works on text-based PDFs. Scanned documents (photocopied contracts, court orders) return empty text. UK/EU firms scan physical documents constantly.
What you need to build:
app/api/documents/upload/route.ts — After extraction, if extractedText.length < 100, attempt OCR. Integrate Tesseract.js (Apache 2.0, runs in Node.js) for OCR. This adds 3-5 seconds to upload time but makes scanned documents fully searchable.
Open-source: tesseract.js (Apache 2.0) — WebAssembly port of Tesseract OCR engine. Works in Node.js without native dependencies. Supports 100+ languages including English, French, German, Spanish.
6.4 Mobile App / PWA
UK solicitors and US attorneys are increasingly mobile-first, especially for time logging (capturing time on the go). Your web app should be a PWA (Progressive Web App) at minimum.
What you need to build:
app/manifest.ts — Add Next.js PWA manifest. Install next-pwa (MIT license). Enable service worker for offline capability. Add home screen install prompts.
Specific mobile-priority features: (1) Quick time entry from any page (floating action button), (2) Push notifications for upcoming deadlines (use Web Push API), (3) Offline document viewing (cache last 10 documents).
6.5 AI Features — Citation Accuracy Disclaimer
Your legal research feature generates citations that look real but may be hallucinated. This is a serious professional liability issue. Every research result must include a prominent disclaimer: "AI-generated citations must be verified in official legal databases before use in court filings or client advice." Add a "Verify Citation" button that opens BAILII (UK), Google Scholar (US), or EUR-Lex (EU) with the case name pre-filled in the search.

PART 7 — PRICING STRATEGY FOR UK/US/EU MARKET
For context: Clio charges $49–$149/user/month. MyCase charges $39–$89. With your AI features, you can charge a premium:
Solo/Small firm (1-5 attorneys): $89/user/month — includes all core features + AI
Mid-size firm (6-25 attorneys): $149/user/month — adds client portal, trust accounting, workflow templates
Enterprise (25+ attorneys): Custom pricing — adds dedicated instance, SLA, audit logs, SSO, compliance reporting
UK market: Price in GBP. £69/£119/£custom. Emphasize SRA compliance, UK legal aid billing, GDPR tools.
EU market: Price in EUR. Emphasize GDPR by design, multi-language support (add French, German, Spanish to the UI — use next-intl MIT license for i18n).
Legal OS is a unified, AI-native legal practice operating system designed to make every other legal software subscription obsolete. It combines the best capabilities of every competitor — Clio's integration breadth, Filevine's AI depth, Smokeball's automatic time capture, LEAP's built-in accounting, MyCase's simplicity, and PracticePanther's workflow automation — into a single platform with transparent pricing, a modern interface, and an AI layer that runs through every module.

The guiding principle is zero switching cost for the attorney's brain. Every action a lawyer already takes — opening Word, reading an email, taking a phone call, reviewing a document — should automatically produce a usable record in Legal OS without any manual data entry.

---

### 1. Core Architecture Philosophy

Legal OS is built as a cloud-native, multi-tenant SaaS platform hosted on AWS, with a progressive web application that works identically on Windows, Mac, iOS, and Android. There is no desktop-only dependency. The platform stores all data in an encrypted, jurisdiction-aware data layer with SOC 2 Type II, ISO 27001, HIPAA, and FedRAMP-ready compliance from day one.

Every module shares a single data model. A contact created during intake is the same contact object referenced in billing, documents, the client portal, and accounting — there is no duplication, no sync lag, and no reconciliation needed between modules. This is the foundational technical constraint the engineering team must enforce: one object, one record, referenced everywhere.

The AI layer — called Lex — is not a chatbot bolted onto the side of the platform. It is an inference engine embedded in every module that observes context and acts on it. Lex does not wait to be asked. It watches what the user is doing and either acts automatically or surfaces a suggestion with a one-click confirmation.

---

### 2. Automatic Activity Intelligence (The Time Capture Engine)

This is Legal OS's most commercially critical feature and must be built to exceed Smokeball's BillBoost capability in every dimension.

The system installs a lightweight background agent on the user's Windows or Mac computer. This agent monitors activity across Microsoft Word, Outlook, Gmail, Google Docs, Chrome, Safari, Edge, phone calls via a softphone integration, and Zoom or Teams video calls. Every activity is classified in real time: which matter it belongs to, what type of work it represents (drafting, reviewing, communicating, researching), and how long it lasted.

The classification engine uses a combination of document name matching, email subject and contact matching, calendar event metadata, and a fine-tuned ML model trained on legal work patterns. When the system is not certain which matter an activity belongs to, it holds the activity in a "pending" queue and asks the attorney to confirm the assignment with a single click rather than discarding it.

At the end of each day, the attorney opens the Time Review panel and sees every activity grouped by matter, already described with a professional billing narrative. For example, a 23-minute session editing "Smith_SettlementDraft_v3.docx" becomes "Reviewed and revised draft settlement agreement — 0.4 hrs." The attorney can edit the description, adjust the duration, split the entry across two matters, or approve it as-is. Approved entries flow directly into the billing ledger.

Phone calls are captured through a desktop softphone integration and a mobile app call logger. When a call is made or received from a number associated with a contact in the system, it is automatically attached to that contact's matter. If the number is not recognized, the system creates a pending entry and prompts the attorney to identify the caller.

The system also runs a passive email monitor. Every inbound and outbound email is automatically matched to a contact and matter using the email address, domain, and subject line. Matched emails are filed into the matter's communication timeline without any attorney action. Unmatched emails surface in a daily digest for the attorney to assign or dismiss in bulk.

The result is a complete, verified record of every billable minute — without a single manual timer start.

---

### 3. Matter Management

When a new matter is created, the attorney selects a practice area from a predefined list (personal injury, family law, immigration, real estate, criminal defense, business litigation, estate planning, and 20+ others) and a matter subtype within it. This selection configures the matter automatically: it loads the correct task template sequence, the applicable jurisdiction-specific court forms, the correct billing code categories, and the relevant deadline calculation rules.

The Matter Workspace is the central view. It is organized as a persistent left sidebar showing the matter name, status, assigned team members, key dates, and a financial summary (billed, unbilled, collected, outstanding trust balance). The main content area switches between tabs: Timeline, Documents, Tasks, Billing, Communications, Notes, and Contacts.

The Timeline tab shows every event — documents created or edited, emails sent or received, calls made, time entries logged, invoices generated, payments received, court deadlines triggered — in a single chronological feed. Each entry is time-stamped and linked to the source record. Attorneys can filter the timeline by event type or date range.

The Tasks tab shows a Kanban board organized by phase. Each phase corresponds to a stage of the matter lifecycle (e.g., for personal injury: Intake → Investigation → Demand → Litigation → Settlement → Closed). Tasks within each phase are auto-generated when the matter enters that phase based on the matter type template. Tasks can be assigned to specific team members, given due dates, linked to specific documents, and marked with priority levels. Moving a matter to the next phase triggers the next set of tasks automatically.

Matters can be connected to each other — for example, a client who has both a personal injury matter and a follow-on workers' compensation matter will have both matters visible under their contact record, and shared documents (medical records, insurance correspondence) can be linked to both without duplication.

Matter permissions are granular. The managing partner can grant a specific paralegal access only to the documents tab of a specific matter. Co-counsel from an external firm can be given read-only access to the timeline. Clients are given access only to the client portal view, which shows a curated subset of matter information.

---

### 4. Intelligent Intake and CRM

Before a matter exists, there is a lead. Legal OS includes a full client relationship management layer that tracks every prospective client from first contact to signed retainer.

The intake process begins when a prospective client submits a web form. Legal OS provides embeddable intake widgets for the firm's website — customizable forms built in a drag-and-drop editor, with conditional logic (e.g., "if the injury occurred more than three years ago, show a statute of limitations warning"). Completed form submissions arrive in the Intake Queue, where an intake coordinator or attorney reviews them.

Lex scores each lead automatically based on configurable criteria: practice area match, case value indicators, conflict check results, and geographic jurisdiction. High-scoring leads are flagged for priority follow-up. Lex can also send an automated acknowledgment email immediately upon submission, schedule a consultation, and send a calendar invite — all without human intervention.

When the intake coordinator reviews a lead and decides to proceed, they click "Convert to Matter." The system creates the matter, pre-populates all fields from the intake form data, runs an automatic conflict check against all existing contacts and opposing parties in the database, and generates a retainer agreement using the applicable template. The retainer is sent for e-signature through the built-in e-signature module.

If the conflict check finds a potential conflict, the matter creation is paused and a conflict alert is sent to the managing partner before any further work is done or any information is shared with the prospective client.

Leads that are not converted are tracked in the CRM pipeline with follow-up task sequences. If a prospective client re-contacts the firm three months later, their original inquiry, all prior communications, and the reason for non-conversion are immediately visible to whoever handles the call.

---

### 5. Document Management and Automation

Legal OS stores all documents in a single, encrypted, searchable repository. Documents are organized by matter but can be tagged with multiple categories, making cross-matter retrieval possible without duplication.

Every document is versioned automatically. When an attorney opens a document, edits it, and saves it, a new version is created and the prior version is retained. The version history shows who made each change, when, and from what device. Any version can be restored with one click.

The document template system allows firms to build master precedent documents in Microsoft Word or in the Legal OS in-browser editor. Template fields are defined using a tag syntax (e.g., {{client.fullname}}, {{matter.court}}, {{matter.filingdate}}), and the system populates these fields automatically when a document is generated from the template. Templates can include conditional blocks — sections that appear only if a certain matter field is populated — and repeating blocks for things like lists of multiple defendants.

The template library is organized by practice area and jurisdiction. Legal OS ships with a pre-built library of over 25,000 jurisdiction-specific court forms covering all 50 U.S. states, U.K. courts, Canadian provinces, and Australian states. Forms are updated automatically when court rules change — the firm does not need to manage form updates manually.

The in-browser PDF editor allows attorneys to annotate, redact, and fill PDF forms without downloading them. Redaction is permanent and court-compliant — redacted content is not merely hidden but removed from the underlying file.

E-filing is integrated directly for federal courts and state courts in all jurisdictions where electronic filing is mandatory. The attorney selects "File with Court" from the document menu, the system checks formatting compliance, generates the required filing metadata, and submits directly to the court's e-filing portal. Filing confirmation and stamped copies are automatically saved back to the matter.

E-signatures are built in with no third-party dependency. The attorney selects a document, designates signature fields, and sends a signing request to any number of recipients. Recipients sign from any device without creating an account. Signature audit trails are automatically stored alongside the executed document.

---

### 6. Built-in Legal Accounting

Legal OS includes a complete, GAAP-compliant accounting system with no dependency on QuickBooks or any external tool. This is a foundational differentiator and must be architected as a first-class module, not an afterthought integration.

The accounting module maintains separate ledgers for the office account and the trust (IOLTA) account. Every financial transaction — time entry, expense, invoice, payment, disbursement, trust deposit, trust withdrawal — is recorded as a double-entry bookkeeping transaction. The system enforces the accounting equation at the transaction level; it is architecturally impossible for the ledger to go out of balance.

Trust accounting is built to comply with ABA Model Rules and all state bar requirements. When a client retainer is deposited into trust, it is recorded against that client's individual trust ledger. When the firm earns fees, the system generates a transfer request from trust to the office account, which the attorney reviews and approves before the funds move. The system prevents trust account overdrafts at the transaction level — a withdrawal that would take the client's trust balance below zero is blocked with an error before it can be submitted.

Three-way trust reconciliation (client ledger total = trust account balance = bank statement balance) is generated automatically at any time and can be submitted directly to the state bar if required.

Bank feeds connect via secure open banking integrations, importing transactions from the firm's bank accounts daily. The system matches imported bank transactions against recorded accounting entries automatically. Unmatched transactions surface in a reconciliation queue for the bookkeeper to review.

The accounting module produces a full suite of financial statements: profit and loss, balance sheet, cash flow statement, accounts receivable aging, trust account statements, and matter-level profitability reports. Reports can be exported to Excel or PDF, and a read-only accountant access role allows the firm's external CPA to view reports without accessing matter data.

For firms that have an existing QuickBooks relationship and prefer to keep it, a bidirectional real-time sync is available — but it is optional, not required.

---

### 7. Billing and Payments

Legal OS supports every billing model used in legal practice: hourly, flat fee, contingency, subscription retainer, blended rate, and LEDES-compliant matter billing for corporate clients.

Billing rates are configurable at multiple levels: firm default, practice area, matter type, individual attorney, and individual matter. A complex matter can have different billing rates for different timekeepers, and the system applies the correct rate automatically when a time entry is logged.

Invoice generation is one click from the matter billing tab. The system aggregates all approved time entries and expenses for the selected period, applies any discounts or write-offs the attorney has marked, and generates a branded invoice PDF. The invoice can be reviewed and edited before sending. Once sent, it is posted to the client portal and an email notification with a secure payment link is sent to the client.

Clients can pay by credit card, ACH bank transfer, or Pay Later via a buy-now-pay-later integration. International wire transfer is supported for cross-border matters. The payment gateway is built in — there is no separate LawPay account or Stripe account required, though both can be connected as alternatives if the firm prefers.

Payments received through the portal are automatically reconciled against the invoice, the accounts receivable ledger is updated, and the attorney receives a notification. If the payment was made from trust funds, the trust ledger is updated simultaneously.

Automated payment reminders are sent on a schedule the firm configures — for example, a reminder three days before the due date, another on the due date, and a final notice seven days after. The reminder language and schedule are customizable. The attorney can suppress reminders for specific clients or matters where automated follow-up would be inappropriate.

Batch invoicing allows a billing administrator to generate all outstanding invoices for all matters in a single operation — reviewing them on a summary screen, making bulk adjustments, and sending them all with one confirmation. This replaces the end-of-month billing marathon with a supervised, automated process.

---

### 8. The Lex AI Engine

Lex is the AI system that runs beneath every module of Legal OS. It is not a single model but a coordinated set of specialized agents, each trained for a specific legal task, orchestrated by a routing layer that directs each request or observation to the appropriate agent.

Lex operates in two modes: ambient and on-demand.

In ambient mode, Lex observes the user's activity and the matter's data without being asked. It watches for patterns that indicate a needed action: a note mentioning a phone call with no corresponding time entry, a deadline approaching with no task assigned to prepare for it, a document referencing a party name that does not match the matter's contact list, a trust balance falling below the agreed retainer threshold. When it detects these patterns, it surfaces a notification with a one-click action — "Log missed time entry: 0.3 hrs phone call with client, approve?" — rather than a lengthy alert requiring navigation.

In on-demand mode, the attorney types or speaks a question or instruction in natural language. Lex answers from the matter's own data first, then from the firm's broader data, then from integrated legal databases. When Lex answers from external sources, it cites the source and confidence level for every claim, in a format attorneys can verify and rely on. Lex never presents generated text as factual without a citation.

The specific capabilities of Lex are organized into the following functional areas:

Document Intelligence: Lex can ingest any uploaded document — pleading, contract, medical record, deposition transcript, insurance policy — and produce a structured summary identifying parties, key dates, obligations, risks, and open issues. For medical records, it extracts provider names, treatment dates, diagnoses, and costs into a searchable chronology. For contracts, it flags missing standard clauses, inconsistent terms, and clauses that deviate from the firm's standard positions. For deposition transcripts, it identifies key admissions, contradictions with prior testimony, and open follow-up questions.

Drafting Assistance: Given a brief description of what is needed, Lex drafts a first version of any document the firm has a template for — demand letters, engagement letters, motions, client updates, cease-and-desist letters, settlement agreements. The draft is presented in an editable editor alongside the source matter data it drew from, so the attorney can verify every factual claim in the draft against the underlying record. The attorney edits the draft, and Lex learns the firm's style preferences over time, adjusting future drafts to match.

Deadline Intelligence: Lex maintains a jurisdiction-specific rules engine covering all 50 U.S. states, federal courts, and international jurisdictions. When a triggering event is recorded in the matter (complaint filed, service completed, deposition scheduled), Lex calculates all derivative deadlines, creates tasks for each, assigns them to the appropriate team member, and adds them to the firm calendar. When a court date changes, all dependent deadlines are recalculated automatically and the affected tasks are updated.

Billing Intelligence: Beyond the automatic time capture described above, Lex reviews all time entries for billing narrative quality and suggests improvements. An entry logged as "emails" becomes "Corresponded with client regarding settlement demand and reviewed opposing counsel's response — 0.4 hrs." Lex also flags time entries that appear anomalously short or long for the activity type, prompting the attorney to review them before invoicing.

Research Assistance: Lex can answer legal research questions from within the matter context, drawing on integrated Westlaw and LexisNexis databases where the firm has subscriptions, and from publicly available court opinions and statutes otherwise. Research answers include citations to primary sources and can be inserted directly into the document the attorney is drafting.

Conflict Check: When a new contact is added to any matter or intake record, Lex automatically runs a conflict check against all contacts, opposing parties, witnesses, and related entities across all matters in the firm's database. Results are returned within seconds. If a potential conflict is found, the system flags it with the specific matter and relationship that creates the conflict.

---

### 9. Client Portal

The client portal is a branded, secure web interface available to every client at no extra cost. Clients access it from a link in any communication — no app download required, though a mobile app version is available.

From the portal, clients can view the current status of their matter, described in plain language (not legal jargon), with a visual progress indicator showing where the matter is in its lifecycle. They can view and download documents that the attorney has shared with them. They can review invoices, see their trust balance, and make payments. They can send and receive messages to their attorney through a secure thread that is automatically filed in the matter's communication timeline.

The portal can be white-labeled with the firm's name, logo, and brand colors. Clients see the firm's branding everywhere — there is no "Powered by Legal OS" visible to clients unless the firm chooses to display it.

Attorneys control what each client can see. A specific document can be shared or kept internal. A matter note can be flagged as internal and it will never appear in the portal. Attorneys can set the matter status description that clients see — separate from the internal stage name — so clients always have a clear, layperson-friendly view of their case.

Automated status updates can be configured: when the matter moves to a new phase, a portal notification and email is automatically sent to the client with a customized message. This eliminates the "where is my case?" phone calls without requiring the attorney to draft update emails manually.

---

### 10. Integrations and API

Legal OS ships with deep, native integrations in the following categories:

Microsoft 365: Word, Outlook, Teams, SharePoint, and OneDrive are integrated at the OS level. The background activity agent captures time from Word and Outlook automatically. Documents saved in SharePoint or OneDrive sync to the matter document repository. Teams calls are captured and logged. Calendar events in Outlook sync bidirectionally with the Legal OS calendar.

Google Workspace: Gmail, Google Calendar, Google Docs, and Google Drive are integrated equivalently. Gmail threads are matched to matters and filed automatically. Google Calendar syncs bidirectionally. Google Docs can be opened and edited natively within Legal OS.

Accounting: QuickBooks Online and Xero are available as optional bidirectional syncs for firms that prefer to maintain a separate accounting system.

Legal Research: Westlaw and LexisNexis are integrated via API, allowing Lex to draw on these databases for research assistance. The firm's existing subscription credentials are used — Legal OS does not resell research access.

Court E-Filing: Integrated with Tyler Technologies' Odyssey File and Serve, File and ServeXpress, and state-specific portals. Federal court PACER/ECF access is integrated for docket monitoring and filing.

Communication: Twilio-powered SMS messaging allows attorneys to send and receive texts from a firm number, automatically logged to the matter. VoIP integration supports call logging from desk phones and softphones.

Payment: Beyond the built-in gateway, Stripe, LawPay, and Square are available as alternative payment processors for firms with existing relationships.

The open REST API is available on all paid tiers above the entry level. It is fully documented with an interactive sandbox, OAuth 2.0 authentication, and webhooks for real-time event notification. Zapier and Make (formerly Integromat) connectors are published and maintained, enabling no-code automation with thousands of external applications. For enterprise clients, a dedicated API success engineer is available to support custom integration development.

---

### 11. Reporting and Analytics

Legal OS provides a layered reporting system that serves three different audiences: the practicing attorney, the firm administrator, and the managing partner.

The attorney-level dashboard shows unbilled time for the current period, upcoming deadlines for all active matters, recent client portal activity, and an earnings-to-date figure. It is designed to be scanned in 30 seconds at the start of the day.

The firm administrator view shows all open matters by status, all time entries pending approval, all invoices outstanding by aging bucket, trust account balances by client, and staff utilization rates. Every number is clickable to drill into the underlying records.

The managing partner analytics view shows firm-wide financial performance: revenue by practice area, by originating attorney, by billing rate; collection rates and days-to-payment trends; matter profitability including time invested vs. fees collected; and staff productivity metrics. Predictive forecasting, powered by Lex, projects revenue for the next 30, 60, and 90 days based on current pipeline, historical billing patterns, and outstanding receivables.

Custom reports are built in a drag-and-drop report builder where any data field in the system can be combined into a report, filtered, grouped, and sorted. Reports can be saved, scheduled for automatic delivery by email, and exported to Excel or PDF. There is no need for a separate BI tool.

---

### 12. Security and Compliance

Legal OS is built to exceed the security requirements of every jurisdiction where law firms operate. Data is encrypted at rest using AES-256 and in transit using TLS 1.3. Encryption keys are managed per-firm using hardware security modules — no shared keys across tenants.

Multi-factor authentication is enforced by default. Single sign-on via SAML 2.0 is supported for enterprise clients using identity providers like Okta, Azure AD, or Google Workspace.

Role-based access control is granular to the field level. The system ships with predefined roles (Managing Partner, Associate, Paralegal, Billing Administrator, Receptionist, Read-Only Auditor, External Co-Counsel) and allows custom role definitions. Every data access event is logged in an immutable audit trail.

Data residency options allow firms in the EU, UK, Canada, and Australia to elect that their data is stored exclusively within their jurisdiction. This is a first-class architectural feature, not an afterthought.

The platform holds SOC 2 Type II, ISO 27001, and HIPAA Business Associate Agreement coverage from day one. FedRAMP-ready certification is planned for the roadmap within the first 18 months post-launch.