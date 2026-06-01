# LexAI Technical Deep-Dive: How Features Work

**Complete technical implementation details for all features**

---

# 1️⃣ RISK SCORING SYSTEM

## How Risk Scoring Works

### Overview
Risk scores (0-100) are calculated by AI analysis of documents using Claude API. Each document gets a composite risk score based on multiple factors.

### Implementation Flow

```
Document Upload
    ↓
Extract text (PDF.js or Mammoth for DOCX)
    ↓
Send to Claude API with prompt:
  - Analyze document for legal/financial risks
  - Return JSON: { riskScore, riskFactors, warnings }
    ↓
Parse AI response
    ↓
Store in Prisma: Document.riskScore (0-100)
    ↓
Display with color coding:
  - 0-30: GREEN (Low risk)
  - 31-60: AMBER (Moderate risk)
  - 61-100: RED (High risk)
```

### Risk Factors Identified

AI looks for:
- **Unusual Clauses** - Non-standard terms that deviate from market practice
- **Liability Issues** - Broad indemnification, unlimited liability
- **One-Sided Terms** - Heavily favors one party
- **Vague Language** - Ambiguous obligations
- **Missing Protections** - No standard protections (limitation of liability, etc.)
- **Extreme Time Limits** - Unreasonable deadlines or survival periods
- **Jurisdiction Issues** - Problematic governing law or forum selection
- **Financial Red Flags** - Unusual pricing, payment terms, or escalation clauses

### Technical Details

**Endpoint:** `POST /api/documents/[id]/extract-clauses`

**Prompt sent to Claude:**
```
Analyze this legal document for risks and issues.
Return a JSON object with:
{
  riskScore: number (0-100),
  riskFactors: string[],
  keyTerms: string[],
  parties: string[],
  summary: string,
  obligations: string[]
}
```

**Storage:**
```prisma
model Document {
  riskScore: Int?              // 0-100
  riskFactors: String?         // JSON array
  keyTerms: String?            // JSON array
  parties: String?             // JSON array
  summary: String?
}
```

### Risk Recalculation
- Risk score is **calculated once** on upload (no real-time updates)
- To update: re-upload document (old one overwritten by ID)
- Scores are **deterministic** - same document gets similar score each time

---

# 2️⃣ HEALTH SCORE / MATTER HEALTH

## How Matter Health Works

### Overview
Health scores track the overall status/urgency of a matter. Calculated from multiple signals.

### Implementation

```typescript
// Health score based on:
healthScore = calculateFromSignals({
  deadlineUrgency,        // Days until next deadline (higher urgency = lower score)
  openIssuesCount,        // Number of unresolved tasks
  documentsReviewed,      // % of documents analyzed
  taskCompletion,         // % of tasks completed
  communicationRecency,   // Days since last update
  riskLevel,              // Average document risk scores
})

// Formula (simplified):
healthScore = 100 - (urgency*20 + issues*5 + risk*15 + inactivity*10)
// Clamped to 0-100
```

### Health Score Ranges
- **90-100:** Excellent - No issues, low urgency, all tasks on track
- **75-89:** Good - Manageable, some upcoming deadlines
- **60-74:** Fair - Needs attention, approaching deadlines
- **40-59:** Poor - High urgency, multiple issues, risky documents
- **0-39:** Critical - Urgent action needed

### Data Flow

```
Matter Created
    ↓
Every action updates matter:
  - Document uploaded → Recalculate health
  - Deadline created → Recalculate health
  - Task completed → Recalculate health
  - Time logged → Recalculate health
    ↓
Health score stored in: Matter.healthScore
    ↓
Dashboard displays with color coding:
  - Green (90+), Yellow (60-89), Red (<60)
```

### Technical Implementation

**Calculation Trigger:** On matter update via webhook/trigger

**Calculation logic location:** `lib/utils.ts` → `calculateMatterHealth()`

**Storage:**
```prisma
model Matter {
  healthScore: Int?  // 0-100, null if not calculated yet
}
```

---

# 3️⃣ TIME TRACKING & BILLING SYSTEM

## How Time Entries Work

### Overview
Time entries are logged hours for a matter. Each entry tracks:
- **Description** - What work was done
- **Hours** - Time spent (decimal format: 1.5 = 1hr 30min)
- **Rate** - Billing rate ($/hour)
- **Narrative** - AI-generated professional description
- **Billable Status** - Is this billable to client?
- **Billed Status** - Has this been invoiced?

### Data Model

```prisma
model TimeEntry {
  id            String
  description   String        // What user typed (e.g., "doc review")
  hours         Float         // 1.5
  billableHours Float?        // If different from hours
  rate          Float?        // $350/hr
  narrative     String?       // AI-generated narrative
  matterId      String        // Which matter
  userId        String        // Who logged it
  date          DateTime      // When work was done
  billable      Boolean       // Mark as billable?
  billed        Boolean       // Already invoiced?
  invoiceId     String?       // Which invoice includes this
}
```

### Time Entry Flow

```
Attorney logs time
    ↓
POST /api/billing with:
{
  description: "contract review",
  hours: 2.5,
  matterId: "matter-001",
  rate: 350,
  billable: true
}
    ↓
Generate AI Narrative:
  - Send to Claude: "Make this billable: 'contract review'"
  - Claude returns: professional narrative
    ↓
Store in database with:
  - narrative (AI-generated)
  - billable (true)
  - billed (false initially)
  - invoice (none yet)
    ↓
Calculate revenue: 2.5 hours × $350 = $875
```

### AI Narrative Generation

**Endpoint:** `POST /api/billing/narrative`

**Prompt to Claude:**
```
Generate a professional legal billing narrative for:
Description: "contract review"
Matter: "M&A Acquisition"
Hours: 2.5

Keep it concise, specific, valuable. Professional tone.
```

**Example Output:**
```
"Comprehensive review of 200-page asset purchase agreement including analysis of representations, warranties, conditions precedent, indemnification provisions, and material adverse change definitions. Prepared summary memo highlighting key risks and negotiation points for client discussion."
```

### Revenue Calculation

```typescript
// Per time entry
revenue = hours × rate

// Per matter (aggregated)
matterRevenue = SUM(timeEntry.hours × timeEntry.rate)
                WHERE matterId = X AND billable = true

// Firm-wide (aggregated)
firmRevenue = SUM(all billable time entries) for period
utilization = billableHours / totalHours × 100
```

---

# 4️⃣ BILLING & INVOICING SYSTEM

## How Invoicing Works

### Overview
Invoices aggregate time entries into professional bills for clients.

### Invoice Data Model

```prisma
model Invoice {
  id        String      @id @default(cuid())
  invoiceNo String      @unique  // INV-2024-001
  matterId  String      // Which matter
  matter    Matter      @relation(fields: [matterId])
  clientName String     // Client being billed
  amount    Float       // Total before tax
  tax       Float?      // Tax amount
  status    String      // DRAFT, SENT, PAID
  dueDate   DateTime?   // When payment due
  paidDate  DateTime?   // When actually paid
  entries   TimeEntry[] // Linked time entries
  firmId    String
}
```

### Invoice Generation Flow

```
Lawyer selects time entries to invoice
    ↓
POST /api/billing/invoice with:
{
  matterId: "matter-001",
  entryIds: ["time-001", "time-002"],
  taxRate: 0.10,
  dueDate: "2024-02-15"
}
    ↓
Server validates:
  - All entries for same matter
  - All entries marked billable = true
  - None already invoiced (billed = false)
    ↓
Calculate invoice:
  - subtotal = SUM(hours × rate for selected entries)
  - tax = subtotal × 0.10
  - total = subtotal + tax
    ↓
Generate invoice number:
  - Format: INV-YYYY-***
  - Auto-increment counter
    ↓
Create Invoice record:
  - status: "DRAFT"
  - amount: subtotal
  - tax: tax amount
    ↓
Link time entries:
  - Update TimeEntry.invoiceId = new invoice ID
  - Update TimeEntry.billed = true
    ↓
Return invoice details to UI
```

### Invoice Status Flow

```
DRAFT (created, not sent)
  ↓ (user clicks "Send")
SENT (sent to client, awaiting payment)
  ↓ (payment received)
PAID (payment confirmed)
```

### Revenue Recognition

```typescript
// Revenue by status
sentRevenue = SUM(invoices where status = "SENT" or "PAID")
paidRevenue = SUM(invoices where status = "PAID")

// For accounting:
- DRAFT invoices: Not recognized
- SENT invoices: Recognized as A/R (Accounts Receivable)
- PAID invoices: Recognized as cash revenue
```

---

# 5️⃣ WRITE-OFF RISK ANALYSIS

## How Write-Off Detection Works

### Overview
AI analyzes time entries to identify billing risk - entries that might be written off by clients or questioned.

### Risk Factors

```
"doc review" → ⚠️ Too vague
  Why: Client can't tell what was reviewed or why it took that time

"call with client" → ⚠️ Vague - no detail
  Why: What was discussed? How does it advance the matter?

6.0 hours on "research" → ⚠️ Unusually long
  Why: Single day of research that long needs more detail

Multiple 0.1 hour entries → ⚠️ Fragmentation
  Why: Many small entries suggest incomplete time capture
```

### Detection Algorithm

```
For each time entry:

vagueness_score = 0
IF description contains only verb (review, call, meeting)
  vagueness_score += 30

IF description < 15 characters
  vagueness_score += 20

IF hours > 4.0 AND description_length < 50
  vagueness_score += 25  // Long, vague entry

IF time NOT captured same day (date != today)
  vagueness_score += 15  // Retrospective entry

IF rate inconsistent with attorney level
  vagueness_score += 20  // Unusually high/low rate

// Final write-off risk
writeOffRisk = vagueness_score + expertHeuristics()
// 0-100 scale:
// 0-30: Low risk
// 31-60: Medium risk
// 61-100: High write-off risk
```

### AI Write-Off Review Endpoint

**Endpoint:** `POST /api/billing/review`

```typescript
// For each entry marked HIGH RISK:
async function generateSuggestion(entry: TimeEntry) {
  const suggestion = await claude.invoke({
    prompt: `
      This time entry has vague description.
      Current: "${entry.description}"

      Generate a more billable, specific description that:
      1. Shows value delivered
      2. References specific documents/tasks
      3. Explains why it took this time
      4. Uses professional language

      Return only the suggested narrative.
    `
  })
  return suggestion
}
```

### Write-Off Calculation

```typescript
totalEntries = all entries for period
riskyEntries = entries with writeOffRisk > 60
estimatedWriteOff = SUM(hours × rate) for riskyEntries

writeOffPercentage = estimatedWriteOff / totalRevenue × 100
```

---

# 6️⃣ UTILIZATION RATE CALCULATION

## How Utilization Works

### Definition
**Utilization Rate** = Billable Hours / Total Hours × 100%
- Shows what % of time attorney spends on billable work
- Benchmark: 75% is industry standard
- Below 75% = inefficient time use or admin overhead

### Calculation

```typescript
// For an attorney

// Calendar period (e.g., last month)
startDate = "2024-01-01"
endDate = "2024-01-31"

// Get all time entries
allEntries = TimeEntry.findMany({
  where: {
    userId: attorney.id,
    date: { gte: startDate, lte: endDate }
  }
})

// Sum hours
totalHours = SUM(allEntries.hours)
billableHours = SUM(allEntries.filter(e => e.billable).hours)

// Calculate
utilization = (billableHours / totalHours) × 100

// Example:
// Total hours: 40 (one work week)
// Billable: 30 (client work)
// Non-billable: 10 (admin, CLE, meetings)
// Utilization: 30/40 × 100 = 75%
```

### Dashboard Display

```
Utilization Rate: 75%
[████████████████░░]  75%

Status:
✅ "Excellent — above industry benchmark" (if >= 75%)
⚠️ "Below benchmark — review time capture" (if < 75%)
```

### Firm-Wide Aggregation

```typescript
// For entire firm (all attorneys)

firmUtilization = SUM(billableHours for all users)
                  / SUM(totalHours for all users)
                  × 100

// Shows overall firm efficiency
```

---

# 7️⃣ DOCUMENT ANALYSIS & EXTRACTION

## How Document Processing Works

### Overview
When document uploaded, AI extracts structure, identifies key elements, calculates risk.

### Document Upload Flow

```
User uploads PDF/DOCX
    ↓
File validation:
  - Check MIME type
  - Check size (max 10MB)
  - Check extension (.pdf, .docx)
    ↓
Extract text:
  IF PDF:
    Use pdfjs-dist to extract pages
    Combine all page text
  IF DOCX:
    Use Mammoth library to extract
    Convert to plain text
    ↓
Chunk document:
  Split into 1000-char chunks
  Create DocumentChunk records
  Index for search
    ↓
Send to Claude for analysis:
  Full document text
  Prompt: Extract structure, risks, parties, obligations
    ↓
Parse Claude response JSON:
{
  summary: "NDA between TechCorp and DataVault...",
  riskScore: 45,
  parties: ["TechCorp", "DataVault"],
  obligations: ["maintain confidentiality", "return materials..."],
  keyTerms: ["3 year term", "worldwide scope"],
  riskFactors: ["unusual", "costly"]
}
    ↓
Store Document record:
  - riskScore: 45
  - parties: JSON.stringify(parties)
  - obligations: extracted
  - summary: generated
    ↓
Create DocumentChunks:
  - Break full text into chunks
  - Store with index for search
```

### Storage Structure

```prisma
model Document {
  id              String
  filename        String        // "contract.pdf"
  originalName    String        // What user saw
  content         String?       // Full text
  summary         String?       // AI summary
  riskScore       Int?          // 0-100
  riskFactors     String?       // JSON: ["factor1", "factor2"]
  keyTerms        String?       // JSON: ["term1", "term2"]
  parties         String?       // JSON: ["Party A", "Party B"]
  chunks          DocumentChunk[]
}

model DocumentChunk {
  id         String
  documentId String
  content    String        // 1000 char chunk
  chunkIndex Int           // Position in doc
  embedding  String?       // Vector embedding for search
}
```

### Clause Extraction

**Endpoint:** `POST /api/documents/[id]/extract-clauses`

```typescript
// AI identifies and tags clauses

const clauseTypes = [
  "INDEMNIFICATION",
  "LIMITATION_OF_LIABILITY",
  "NON_COMPETE",
  "CONFIDENTIALITY",
  "TERMINATION",
  "PAYMENT_TERMS",
  "GOVERNING_LAW",
  // etc.
]

// For each clause found:
return {
  clauseType: "NON_COMPETE",
  content: "For 12 months after termination...",
  riskLevel: "MEDIUM",
  isDeviation: true  // Non-standard term
}
```

### Q&A on Documents

**Endpoint:** `POST /api/documents/[id]/query`

```typescript
// User asks: "What are the termination clauses?"

const answer = await claude.invoke({
  prompt: `
    Document:
    ${document.content}

    Question: "What are the termination clauses?"

    Answer based only on document above.
  `
})

// Returns relevant sections with context
```

---

# 8️⃣ LEGAL RESEARCH ENGINE

## How Legal Research Works

### Overview
User asks jurisdiction-specific legal question, AI returns answer with citations.

### Research Flow

```
User enters:
  - Question: "Can non-competes be enforced in NY?"
  - Jurisdiction: "New York"
    ↓
POST /api/research with question + jurisdiction
    ↓
Claude with legal knowledge:
  - Analyze question
  - Apply jurisdiction law
  - Return: answer + citations + counterarguments
    ↓
Parse response:
{
  answer: "NY courts enforce non-competes if...",
  citations: [
    {
      case: "Case Name",
      citation: "123 F. 3d 456",
      relevance: "Established enforceability test"
    }
  ],
  weaknesses: [
    "Recent trend against enforcement if terminated without cause",
    "Geographic scope must be reasonable"
  ]
}
    ↓
Store ResearchQuery:
  - question
  - answer
  - citations (JSON)
  - jurisdiction
    ↓
Display with:
  - Answer text (multi-paragraph)
  - Citations with links
  - Counterarguments/weaknesses
  - Option to generate memo
```

### Research Query Model

```prisma
model ResearchQuery {
  id           String
  question     String        // User's question
  answer       String?       // Claude's analysis
  citations    String?       // JSON array of cases
  jurisdiction String?       // Which jurisdiction
  userId       String        // Who asked
  createdAt    DateTime
}
```

### Memo Generation

**Endpoint:** `POST /api/research/memo`

```typescript
// Takes research result + query

const memo = await claude.invoke({
  prompt: `
    Format this into professional legal research memorandum:

    Question: ${query.question}
    Answer: ${query.answer}
    Citations: ${JSON.stringify(query.citations)}

    Include:
    1. Issue statement
    2. Legal analysis
    3. Supporting authorities
    4. Conclusion
  `
})

// Returns formatted memo ready to send to client
```

---

# 9️⃣ DRAFT GENERATION SYSTEM

## How Document Generation Works

### Overview
User specifies document type + parameters, AI generates professional legal document.

### Draft Generation Flow

```
User selects:
  - Type: "NDA"
  - Jurisdiction: "New York"
  - Parties: "TechCorp Inc. and DataVault LLC"
  - Details: "3 year confidentiality, worldwide scope"
    ↓
POST /api/drafts with parameters
    ↓
Claude with legal templates:
  - Select appropriate template
  - Customize for jurisdiction
  - Fill in parties/terms
  - Generate professional document
    ↓
Parse and store Draft:
{
  type: "NDA",
  title: "NDA - TechCorp and DataVault",
  content: "FULL DOCUMENT TEXT HERE",
  matterId: (optional)
}
    ↓
Return to UI for:
  - Display
  - Editing
  - Download
  - Iteration
```

### Draft Model

```prisma
model Draft {
  id        String
  title     String        // "Asset Purchase Agreement - TechCorp"
  type      String        // NDA, EMPLOYMENT, ENGAGEMENT_LETTER, etc.
  content   String        // Full document text
  matterId  String?       // Which matter
  userId    String        // Who created it
  createdAt DateTime
  updatedAt DateTime
}
```

### Supported Draft Types

```typescript
const DRAFT_TYPES = [
  'NDA',
  'EMPLOYMENT_AGREEMENT',
  'ENGAGEMENT_LETTER',
  'DEMAND_LETTER',
  'ASSET_PURCHASE_AGREEMENT',
  'SERVICE_AGREEMENT',
  'PARTNERSHIP_AGREEMENT',
  'LEASE_AGREEMENT',
  'MEMO',
  'BRIEF'
]
```

### Generation Prompt

```
Generate a professional [TYPE] document with:
- Jurisdiction: [STATE]
- Parties: [PARTIES]
- Key terms: [DETAILS]

Requirements:
1. Professional legal language
2. Market-standard terms
3. Balanced protections
4. Proper signatures blocks
5. Standard numbering/formatting

Return only the document text, no explanations.
```

---

# 🔟 MATTER MANAGEMENT SYSTEM

## Matter Data Model

```prisma
model Matter {
  id           String
  title        String         // "TechCorp Acquisition"
  type         String         // Litigation, Corporate, M&A, etc.
  status       String         // OPEN, ACTIVE, IN_PROGRESS, CLOSED, ON_HOLD
  clientName   String         // "TechCorp Global"
  clientId     String?        // Link to Client record
  jurisdiction String?        // "Delaware"
  description  String?

  healthScore  Int?           // 0-100
  assignedTo   String?        // Attorney ID

  // Relations
  documents    Document[]
  deadlines    Deadline[]
  timeEntries  TimeEntry[]
  drafts       Draft[]
  invoices     Invoice[]

  createdAt    DateTime
  updatedAt    DateTime
}
```

### Matter Lifecycle

```
1. OPEN
   - Matter created
   - Initial setup
   - Documents being gathered

2. ACTIVE
   - Work actively being performed
   - Deadlines approaching
   - Multiple tasks in progress

3. IN_PROGRESS
   - Critical phase
   - Intensive work needed
   - Multiple deadlines

4. ON_HOLD
   - Work paused
   - Awaiting client decision
   - External dependencies

5. CLOSED
   - Matter completed
   - All tasks done
   - No new work
```

### Matter Statistics

```typescript
// Auto-calculated on matter page
statistics = {
  totalDocuments: count(documents),
  riskDocuments: count(documents where riskScore > 60),
  upcomingDeadlines: count(deadlines where dueDate > now()),
  totalHours: sum(timeEntries.hours),
  totalRevenue: sum(timeEntries.hours × timeEntries.rate),
  activeTasks: count(tasks where status != COMPLETED),
  teamMembers: distinct(timeEntries.userId),
}
```

---

# 1️⃣1️⃣ DEADLINE MANAGEMENT & CASCADE

## Deadline Data Model

```prisma
model Deadline {
  id          String
  title       String        // "File answer to complaint"
  description String?
  dueDate     DateTime      // When it's due
  status      String        // PENDING, IN_PROGRESS, COMPLETED
  priority    String        // HIGH, MEDIUM, LOW
  matterId    String

  dependsOn   String?       // JSON: ["deadline-001", "deadline-002"]
  reminders   String?       // JSON: [{ days: 1, sent: false }]

  createdAt   DateTime
}
```

### Cascade Deadline Logic

```typescript
// If deadline A depends on deadline B:
// IF deadline B changes, automatically recalculate A

updateDeadline(deadline-002) {
  // Deadline-002 is now 3 days later

  // Find all deadlines that depend on deadline-002
  dependents = Deadline.findMany({
    where: {
      dependsOn: { contains: "deadline-002" }
    }
  })

  // Recalculate their dates
  for (dependent of dependents) {
    dependent.dueDate = new Date(deadline-002.dueDate + 1 day)
    dependent.save()
  }

  // Cascade further down
  recursively_update_dependents(dependent)
}
```

### Deadline Reminders

```typescript
// Cron job that runs daily:

function checkDeadlineReminders() {
  // Find all deadlines with reminders
  deadlines = Deadline.findMany({
    where: { reminders: { not: null } }
  })

  for (deadline of deadlines) {
    reminders = JSON.parse(deadline.reminders)

    for (reminder of reminders) {
      daysUntilDeadline = deadline.dueDate - now()

      IF daysUntilDeadline == reminder.days AND !reminder.sent {
        sendReminderNotification(deadline, reminder.days)
        reminder.sent = true
        deadline.reminders = JSON.stringify(reminders)
        deadline.save()
      }
    }
  }
}
```

---

# 1️⃣2️⃣ AUDIT LOGGING SYSTEM

## Audit Log Model

```prisma
model AuditLog {
  id           String
  firmId       String
  userId       String?
  action       String        // "DOCUMENT_UPLOADED", "MATTER_CREATED"
  resourceType String        // "Document", "Matter", "TimeEntry"
  resourceId   String?       // ID of affected resource
  metadata     String        // JSON of what changed
  ipAddress    String?
  createdAt    DateTime
}
```

### Events Logged

```
Document Events:
- DOCUMENT_UPLOADED
- DOCUMENT_DOWNLOADED
- DOCUMENT_DELETED
- DOCUMENT_AI_ANALYZED

Matter Events:
- MATTER_CREATED
- MATTER_UPDATED
- MATTER_STATUS_CHANGED
- MATTER_DELETED

Time Entry Events:
- TIME_ENTRY_LOGGED
- TIME_ENTRY_UPDATED
- TIME_ENTRY_DELETED

Billing Events:
- INVOICE_CREATED
- INVOICE_SENT
- INVOICE_PAID

User Events:
- USER_LOGGED_IN
- USER_LOGGED_OUT
- USER_CREATED
- USER_ROLE_CHANGED

Compliance Events:
- DATA_ACCESSED_BY: [USER]
- EXPORT_INITIATED
- REPORT_GENERATED
```

### Metadata Storage

```typescript
// Example audit log entry
{
  id: "audit-12345",
  action: "DOCUMENT_UPLOADED",
  resourceType: "Document",
  resourceId: "doc-001",
  metadata: {
    filename: "contract.pdf",
    size: 125000,
    uploadedBy: "user-001",
    mimeType: "application/pdf",
    riskScoreCalculated: 45,
    aiAnalysisDuration: 3.2  // seconds
  },
  ipAddress: "192.168.1.100",
  createdAt: "2024-01-15T10:30:00Z"
}
```

### Compliance Queries

```typescript
// Generate access report for client ABC
getAccessReport(clientId, startDate, endDate) {
  logs = AuditLog.findMany({
    where: {
      resourceId: { in: allDocumentsForClient },
      action: { in: ["DOCUMENT_DOWNLOADED", "DOCUMENT_VIEWED"] },
      createdAt: { gte: startDate, lte: endDate }
    }
  })

  report = {
    client: client.name,
    period: `${startDate} - ${endDate}`,
    accessEvents: logs,
    accessedBy: distinct(logs.userId),
    totalAccess: logs.length
  }

  return report
}
```

---

# 1️⃣3️⃣ WORKFLOW AUTOMATION ENGINE

## Workflow Model

```prisma
model WorkflowTemplate {
  id          String
  firmId      String
  name        String        // "Auto Engagement Letter"
  description String?
  trigger     String        // "matter_created", "time_entry_logged"
  conditions  String        // JSON rules
  actions     String        // JSON of actions to take
  isActive    Boolean
  runCount    Int
}

model WorkflowInstance {
  id          String
  templateId  String
  status      String        // RUNNING, COMPLETED, FAILED
  context     String        // JSON of trigger data
  log         String        // JSON of execution steps
  startedAt   DateTime
  completedAt DateTime?
}
```

### Workflow Trigger Types

```typescript
const WORKFLOW_TRIGGERS = [
  'matter_created',         // When new matter added
  'document_uploaded',      // When document uploaded
  'time_entry_logged',      // When time entry added
  'deadline_created',       // When deadline added
  'matter_status_changed',  // When status changes
  'invoice_created',        // When invoice generated
]
```

### Example Workflow

```json
{
  "id": "workflow-001",
  "name": "Auto Engagement Letter",
  "trigger": "matter_created",
  "conditions": [
    {
      "field": "matter.status",
      "operator": "equals",
      "value": "OPEN"
    }
  ],
  "actions": [
    {
      "type": "generate_draft",
      "docType": "ENGAGEMENT_LETTER",
      "parameters": {
        "clientName": "{{matter.clientName}}",
        "matterType": "{{matter.type}}"
      }
    },
    {
      "type": "create_task",
      "title": "Send engagement letter to client",
      "dueDate": "+1 day"
    },
    {
      "type": "notify",
      "target": "assigned_attorney",
      "message": "Engagement letter created for {{matter.title}}"
    }
  ]
}
```

### Workflow Execution

```typescript
// When trigger fires:

async function executeWorkflow(trigger, data) {
  // Find matching workflows
  workflows = WorkflowTemplate.findMany({
    where: {
      trigger: trigger.type,
      isActive: true
    }
  })

  for (workflow of workflows) {
    // Check conditions
    if (!evaluateConditions(workflow.conditions, data)) {
      continue  // Skip this workflow
    }

    // Create execution record
    instance = WorkflowInstance.create({
      templateId: workflow.id,
      status: "RUNNING",
      context: JSON.stringify(data),
      log: []
    })

    // Execute actions in sequence
    for (action of workflow.actions) {
      try {
        result = await executeAction(action, data)
        instance.log.push({
          action: action.type,
          status: "SUCCESS",
          result: result
        })
      } catch (error) {
        instance.log.push({
          action: action.type,
          status: "FAILED",
          error: error.message
        })
        instance.status = "FAILED"
        break
      }
    }

    // Mark complete
    instance.status = "COMPLETED"
    instance.completedAt = now()
    instance.save()
  }
}
```

---

# 1️⃣4️⃣ AUTHENTICATION & SESSION MANAGEMENT

## Auth Flow

```
User submits: demo@lexai.com / Demo@1234
    ↓
POST /api/auth/callback/credentials
    ↓
Credentials Provider:
  1. Find user by email in database
  2. Get stored bcrypt hash
  3. bcrypt.compare(submitted_password, stored_hash)
    ↓
IF password matches:
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    firmId: user.firmId,
    role: user.role
  }
    ↓
NextAuth JWT callback:
  - Create JWT token
  - Encode: {id, email, name, firmId, role}
  - Sign with NEXTAUTH_SECRET
    ↓
Store JWT in:
  - HttpOnly cookie (client-side protected)
  - SessionStorage (memory)
    ↓
Session callback:
  - Add user data to session object
  - Make available to all pages/API routes
    ↓
User logged in!
  - Gets session via useSession() in components
  - All API calls automatically include JWT
```

### Password Security

```typescript
// On seed/registration:
plaintext = "Demo@1234"
salt = bcrypt.genSalt(10)      // 10 rounds
hashed = bcrypt.hash(plaintext, salt)
// Stored in DB: $2a$10$...

// On login:
submitted = "Demo@1234"
stored = $2a$10$...
match = bcrypt.compare(submitted, stored)  // true/false
```

### Session Token Structure

```typescript
JWT Payload (signed):
{
  id: "user-001",
  email: "demo@lexai.com",
  name: "Alexandra Harrison",
  firmId: "firm-001",
  role: "ADMIN",
  iat: 1672531200,    // Issued at
  exp: 1672617600,    // Expires (30 days)
  iss: "https://nextauth.js.org"
}

// Signed with NEXTAUTH_SECRET
// Verification: Check signature, check expiration
```

---

# 1️⃣5️⃣ DATABASE ARCHITECTURE

## Prisma ORM Structure

```
Client (Next.js app)
    ↓ (Prisma Client)
    ↓
Supabase PostgreSQL
    ↓ (pooler)
    ↓ (direct connection for migrations)

Connection pooling:
- DATABASE_URL: "pgbouncer=true"   // For app connections
- DIRECT_URL: Direct to DB         // For migrations/seeding
```

### Key Relations

```
Firm
├── Users (many)
├── Matters (many)
│   ├── Documents (many)
│   ├── Deadlines (many)
│   ├── TimeEntries (many)
│   ├── Invoices (many)
│   └── Drafts (many)
├── Clients (many)
├── Clauses (many - firm standard clauses)
├── AuditLogs (many)
└── Workflows (many)

User
├── Documents (many - uploaded)
├── TimeEntries (many - logged)
├── ResearchQueries (many)
└── Drafts (many - created)

Invoice
└── TimeEntries (many - line items)
```

---

# 1️⃣6️⃣ API ARCHITECTURE

## REST Endpoints Structure

```
Core Resources:
POST   /api/documents
GET    /api/documents
GET    /api/documents/[id]
POST   /api/documents/[id]/extract-clauses
POST   /api/documents/[id]/query          (Q&A)
POST   /api/documents/[id]/download
POST   /api/documents/[id]/redline

GET    /api/matters
POST   /api/matters
GET    /api/matters/[id]
GET    /api/matters/[id]/stats

POST   /api/research
GET    /api/research
POST   /api/research/memo                 (Generate memo)

POST   /api/drafts
GET    /api/drafts
GET    /api/drafts/[id]

POST   /api/billing
GET    /api/billing
POST   /api/billing/narrative              (AI narrative)
POST   /api/billing/review                 (Write-off analysis)
POST   /api/billing/invoice
GET    /api/billing/invoice/[id]
POST   /api/billing/ledes                  (LEDES export)

Utility:
GET    /api/analytics                      (KPIs, charts)
GET    /api/clause-library
POST   /api/clause-library
```

### Response Structure

```typescript
Success:
{
  success: true,
  data: { /* resource data */ },
  message: "Operation completed"
}

Error:
{
  success: false,
  error: "Error message",
  code: "VALIDATION_ERROR"
}

List response:
{
  success: true,
  data: [ /* array */ ],
  count: 42,
  page: 1,
  total: 100
}
```

---

# 🎯 SUMMARY: Technical Stack

**Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, Framer Motion
**Backend:** Node.js, Express (via Next.js API routes)
**Database:** PostgreSQL (Supabase) via Prisma ORM
**AI:** Claude API (Document analysis, research, drafting)
**Auth:** NextAuth with bcrypt
**Utilities:**
- PDF: pdfjs-dist
- DOCX: Mammoth
- Excel export: xlsx
- UI: cmdk, recharts
- Cache: Redis (Upstash)

---

This covers the **complete technical architecture** of how LexAI's major features work behind the scenes!

