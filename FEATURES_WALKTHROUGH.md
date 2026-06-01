# LexAI v2 - Complete Features Walkthrough

**Complete guide to every feature in the LexAI application with detailed explanations and usage instructions.**

---

# 📑 Table of Contents

1. [Dashboard](#-dashboard)
2. [Document Intelligence](#-document-intelligence)
3. [Legal Research](#-legal-research)
4. [Matters Management](#-matters-management)
5. [Draft Generation](#-draft-generation)
6. [Billing & Time Capture](#-billing--time-capture)
7. [Clause Library](#-clause-library)
8. [Analytics & Reporting](#-analytics--reporting)
9. [Intake Management](#-intake-management)
10. [Due Diligence](#-due-diligence)
11. [Litigation Support](#-litigation-support)
12. [Workflows](#-workflows)
13. [Knowledge Base](#-knowledge-base)
14. [Client Portal](#-client-portal)
15. [Settings & Audit](#-settings--audit)

---

## 🏠 Dashboard

**URL:** `/dashboard`

### Purpose
Central hub for all firm activity. Real-time overview of matters, deadlines, and key metrics at a glance.

### Key Components

#### 1. **Stats Grid** (Top section)
Shows 4 main metrics:
- **Active Matters** — Count of open/active legal matters
- **Deadlines This Week** — Urgent deadlines in next 7 days (color-coded: amber if >0, green if 0)
- **Hours This Month** — Aggregated billable hours for current month
- **Documents Processed** — Total documents uploaded and analyzed

**Interaction:** Click any stat card to navigate to that section for details

#### 2. **Upcoming Deadlines Section** (Left column)
- **Shows:** Next 5 urgent deadlines
- **Color Coding:**
  - Red background: Deadlines within 3 days (urgent)
  - Amber background: Deadlines 3-7 days away (warning)
- **Information displayed per deadline:**
  - Days remaining badge (e.g., "3d")
  - Deadline title
  - Associated matter name
  - Priority level (HIGH, MEDIUM, LOW)
  - Relative date ("in 3 days")
- **Action:** Click any deadline to jump to matter details

#### 3. **Quick Actions Panel** (Right column)
One-click shortcuts to core workflows:
- Upload Document → `/documents`
- Legal Research → `/research`
- Generate Draft → `/drafts`
- Log Time → `/billing`
- New Matter → `/matters`

#### 4. **Recent Matters Table** (Full width)
Shows last 5 edited matters with details:
| Column | Description |
|--------|-------------|
| Matter | Matter name (clickable link) |
| Client | Client name |
| Type | Matter type (Contract Review, Litigation, etc.) |
| Status | Color-coded: Blue (ACTIVE/IN_PROGRESS), Green (OPEN), Gray (CLOSED) |
| Updated | When last modified (relative date) |

#### 5. **Live Activity Feed** (Bottom)
Audit log display showing:
- Recent actions across entire firm
- Action type (e.g., "Document Uploaded", "Matter Created")
- Resource type and ID
- Timestamp
- **Purpose:** Team collaboration visibility

### User Experience
- **Role-based data:** Each user sees only their firm's data
- **Real-time updates:** Connects to database on each page load
- **Personalized greeting:** "Good [morning/afternoon/evening], [First Name]"
- **Current date/time:** Displayed in top right

---

## 📄 Document Intelligence

**URL:** `/documents` | Detail: `/documents/[id]`

### Purpose
Upload legal documents (PDFs, DOCX) for AI-powered analysis. Get risk scores, extract obligations, identify parties, and ask questions.

### List View (`/documents`)

#### Upload Zone
- **Type:** Drag-and-drop or click to browse
- **Supported formats:** PDF, DOCX, DOC
- **Size limit:** 10MB max
- **Loading states:**
  - "Uploading file..." → File transfer in progress
  - "Extracting text..." → PDF/DOCX text extraction
  - "AI analysis complete!" → Processing finished

#### Risk Filtering
Filter documents by risk category:
- **All** — Shows all documents
- **High Risk** (61-100) — Red badge, significant issues
- **Moderate** (31-60) — Amber badge, some concerns
- **Low Risk** (0-30) — Green badge, minimal concerns

#### Document Card Display
Each document card shows:
- **File icon** — PDF (red) or DOCX (blue)
- **Filename** — Original upload name
- **File size** — Formatted (KB/MB)
- **Risk score badge** — e.g., "45/100" with color
- **Summary preview** — First 120 characters of AI summary (truncated)
- **Risk bar** — Visual progress bar showing risk level
- **Associated matter** — Which matter document belongs to
- **Upload date** — Short format (e.g., "Jan 15")

**Action:** Click card to open document detail view

#### Metadata
- Document count display
- Loading skeleton placeholders

### Detail View (`/documents/[id]`)

#### Document Overview
- **Full filename** and metadata
- **File size** with download option
- **Upload date** and user who uploaded
- **Associated matter** (if linked)
- **Risk score** with detailed assessment

#### AI-Extracted Content

**1. Parties Identification**
- Who are the signatories?
- Company names and roles
- **Purpose:** Quick identification of involved parties

**2. Key Dates & Deadlines**
- Effective date
- Expiration/termination date
- Renewal dates
- Important milestones
- **Purpose:** Automated deadline extraction

**3. Obligations & Liabilities Section**
Key commitments and responsibilities:
- What must each party do?
- Payment obligations
- Performance requirements
- Liability caps and exclusions
- **Purpose:** Highlight action items

**4. Risk Summary**
- **Overall risk score** (0-100)
- **Risk breakdown:**
  - Unusual clauses
  - Risky terminology
  - Missing standard protections
  - Jurisdiction-specific issues
- **Recommendations for review**

#### Clauses Extraction
- **All clauses identified** in the document
- **Searchable by keyword**
- **Type-labeled:** "Indemnification", "Limitation of Liability", "Termination", etc.
- **Color-coded by type**
- **Copy-to-clipboard** functionality

#### Document Q&A
**Interactive chat with the document:**
- Ask questions: "What are the termination clauses?"
- Get context-specific answers
- References to specific sections
- Example questions provided

#### Document Actions
- **Download** — Original file
- **Share** — Generate secure link for team
- **Link to matter** — Associate with specific matter
- **Extract obligations** — Detailed breakdown
- **Compare** — Compare with other documents (if available)

---

## 🔬 Legal Research

**URL:** `/research`

### Purpose
Ask jurisdiction-specific legal questions and receive AI-powered answers with case citations and statutory references.

### Query Interface

#### Jurisdiction Selection
- **Dropdown menu** with all available jurisdictions:
  - Federal courts and circuits
  - All U.S. states
  - International jurisdictions
  - Default: New York
- **Purpose:** Ensure jurisdiction-specific accuracy

#### Question Input
- **Large textarea** for detailed legal questions
- **Placeholder examples:**
  - "What are the requirements for enforcing a non-compete agreement in New York?"
  - "What's the statute of limitations for contract disputes in California?"
  - "Are non-solicitation clauses enforceable under New York law?"
- **Character limit:** Reasonable (typically 5000+ characters)

#### Submit & Processing
- Click "Research" button to submit
- **Loading state display:**
  - Animated spinner
  - "Researching [Jurisdiction] law..."
  - "Analyzing case law, statutes, and precedents"
  - Typical duration: 10-30 seconds

### Results Display

#### 1. **Legal Analysis Section**
Main answer to the query:
- **Well-formatted paragraphs** with legal language
- **Multiple sections** for complex topics
- **Includes:**
  - Statutory requirements
  - Common law principles
  - Relevant exceptions
  - Jurisdiction-specific nuances
- **Example topics:** Enforceability factors, burden of proof, penalties

#### 2. **Case Citations**
Authoritative supporting cases:
- **For each case:**
  - Case name (e.g., "Smith v. Jones")
  - Citation reference (e.g., "123 F.3d 456")
  - Relevance explanation (how it applies to query)
- **Format:** Each citation in separate card with navy background
- **Quantity:** 3-8 relevant cases typically

#### 3. **Potential Weaknesses / Counterarguments**
Balanced legal analysis:
- **Alternative interpretations** of the law
- **Opposing party arguments**
- **Exceptions and conditions** that affect the analysis
- **Risk factors** to consider
- **Numbered list** (1, 2, 3...)
- **Amber warning styling** to highlight importance

#### 4. **Generate Research Memo**
Convert research into formal memorandum:
- **Button:** "📄 Generate Research Memo"
- **Output format:**
  - Professional legal memo heading
  - Question restated formally
  - Full analysis with proper formatting
  - Organized citations
  - Conclusions and recommendations
- **Actions available:**
  - View in-app (scrollable)
  - Download as text file
  - Copy to clipboard

### Research History

#### Sidebar Panel (Right side)
- **Recent queries list** (up to 10 most recent)
- **For each item:**
  - Question preview (truncated, 2 lines)
  - Jurisdiction
  - Date performed (short format)
- **Interaction:** Click to reload and view previous research
- **Current selection:** Highlighted with navy background
- **Loading state:** Skeleton placeholders

---

## 🏢 Matters Management

**URL:** `/matters` | Detail: `/matters/[id]`

### Purpose
Centralized matter/case management. Create, track, and organize all legal matters with associated documents, deadlines, and time entries.

### List View (`/matters`)

#### Stats Cards
Three quick-view statistics at top:
- **Open** — Matters in OPEN status (green)
- **Active** — Matters in ACTIVE or IN_PROGRESS (blue)
- **Closed** — Matters in CLOSED status (gray)
- **Interaction:** Click to filter by that status

#### Filters

**Type Filter:**
- Dropdown select from matter types
- Options include: Litigation, Corporate, IP, Contract Review, M&A, Tax, etc.

**Status Filter:**
- Quick buttons for status filtering
- Options: OPEN, ACTIVE, IN_PROGRESS, CLOSED, ON_HOLD

**Clear Filters Button:**
- Appears when any filter active
- Resets all filters to "All"

#### Matter Creation Modal
**Button:** "New Matter"

**Form fields:**
- **Title** — Matter name/description
- **Type** — Dropdown (Litigation, Corporate, IP, Contract, M&A, IP, Bankruptcy, Employment, A, Tax, Real Estate, Other)
- **Client Name** — Client company/person
- **Jurisdiction** — Where matter is being handled
- **Description** — Optional detailed description

**Action:** Submit creates new matter and refreshes list

#### Matter List
Each matter card shows:
- **Matter name** — Clickable link to detail page
- **Client name**
- **Matter type** — Label from `getMatterTypeLabel()`
- **Status** — Color-coded badge
- **Updated date** — When last modified (relative)

### Detail View (`/matters/[id]`)

#### Matter Overview
- Full matter details
- Link to all associated documents
- Associated deadlines
- Time entries logged
- Matter status and update history

#### Actions Available
- Edit matter details
- Add deadline
- Upload document to matter
- Log time entry
- Create draft related to matter
- View all associated records

---

## ✍️ Draft Generation

**URL:** `/drafts`

### Purpose
Generate professional legal documents (contracts, briefs, NDAs, demand letters) using AI. Customized to jurisdiction and practice area.

### Left Sidebar: Generation Form

#### Document Type Selection
- **Dropdown** with available templates:
  - NDA (Non-Disclosure Agreement)
  - Contract
  - Demand Letter
  - Memorandum
  - Lease Agreement
  - Employment Agreement
  - Other legal documents
- **Default:** NDA

#### Jurisdiction Selection
- Dropdown of 15+ common jurisdictions
- **Ensures:** Generated documents comply with local law
- **Default:** New York

#### Title (Optional)
- Custom document title
- **If blank:** Auto-generated as "[Type] - [Date]"

#### Matter Selection
- Link draft to a specific matter
- Pulls in client name and matter context
- Optional (no matter required)

#### Parties Information
- Who are the signatories?
- Names and roles needed
- **Purpose:** Customize document to specific parties

#### Document Details
- Specific requirements or customizations
- Key terms and conditions
- Whether mutual, one-way, etc.
- Any special provisions

#### Generate Button
- Starts AI generation
- Shows "Generating..." with spinner
- Typical duration: 30-60 seconds

### Center/Right: Drafts List & Preview

#### Draft List
- **All previously generated drafts** in list view
- For each draft:
  - Title
  - Type
  - Associated matter (if any)
  - Created date
  - **Click to view/edit**

#### Draft Editor
When draft selected:
- **Full document display** in editable format
- **Formatting preserved** from generation
- **Editable:** Change any text
- **Copy to clipboard** option

#### Draft Actions
- **Edit** — Modify generated content
- **Download** — Export as text file
- **Regenerate** — Create new version with different parameters
- **Save version** — Save with timestamp
- **Share** — Generate secure link

---

## 💰 Billing & Time Capture

**URL:** `/billing`

### Purpose
Log billable time, generate billing narratives with AI, review for write-off risk, and generate professional invoices.

### Main Tabs

#### Tab 1: Log Time

**Time Entry Form:**
- **Matter selection** — Which matter is this time for?
- **Description** — Brief description of work (e.g., "Reviewed contract draft")
- **Hours** — Decimal hours (e.g., 1.5)
- **Billable rate** — $/hour (default: $350)
- **Billable checkbox** — Mark as billable vs. non-billable
- **Date** — When work was performed

**AI Narrative Generation:**
- **Button:** "Generate Narrative"
- Takes brief description and creates professional billing narrative
- **Example:**
  - Input: "Reviewed contract"
  - Output: "Thorough review of purchase agreement including risk assessment and preparation of redline suggestions for client consideration"

**Submit:**
- Saves time entry to database
- Refreshes entries list

#### Tab 2: All Entries

**View all time entries:**
- Matter name
- Description
- Narrative (if generated)
- Hours logged
- Rate
- Billable status (YES/NO)
- Billed status (YES/NO)
- Date entered
- **Sort and filter options**

#### Tab 3: AI Write-Off Review

**Purpose:** Identify risky billing entries

**Review Process:**
- Click "Run AI Review"
- AI analyzes all time entries
- Identifies potential write-off risk:
  - Vague descriptions
  - Unusually long entries
  - Inconsistent rates
  - Non-standard time entries

**Results Display:**
- **For each risky entry:**
  - Entry ID and description
  - Risk level (HIGH, MEDIUM, LOW)
  - Specific issue identified
  - AI suggestion for improvement
- **Total write-off risk** — Overall percentage
- **Summary** — Executive summary of findings

#### Tab 4: Generate Invoice

**Invoice Creation:**
- **Matter filter** — Which matter to bill?
- **Entry selection** — Checkboxes to select entries to include
- **Tax rate** — Optional tax percentage
- **Due date** — When bill is due

**Invoice Details:**
- Invoice number auto-generated
- Matter info
- Time entries itemized
- Hours × Rate calculations
- Tax calculation (if applied)
- Total amount due

**Post-Generation:**
- Success message with invoice number
- Invoice amount displayed
- Marked entries as "Billed" (future attempts won't include)

**Export Options:**
- LEDES format export (for litigation)
- PDF download
- Email functionality

---

## 📚 Clause Library

**URL:** `/clause-library`

### Purpose
Build and maintain a firm-wide repository of standard and vetted contract clauses. Searchable and reusable across matters.

### Search & Filter

#### Search Bar
- Full-text search across:
  - Clause title
  - Clause content
  - Clause type
  - Tags
- Real-time filtering as user types

#### Type Filter Pills
- Quick filter by clause type:
  - Indemnification (red)
  - Limitation of Liability (orange)
  - Governing Law (blue)
  - Termination (purple)
  - IP Assignment (yellow)
  - Non-Compete (pink)
  - Confidentiality (indigo)
  - Force Majeure (gray)
  - Dispute Resolution (teal)
  - Payment Terms (green)
  - Warranty (cyan)
  - Assignment (lime)
  - Other (default color)
- **Count badges** show quantity per type

#### Add Clause Button
Opens modal to add new clause to library

### Add/Edit Clause Modal

**Form fields:**
- **Title** — Name of clause (e.g., "IP Assignment - Standard")
- **Type** — From dropdown of clause types
- **Content** — Full clause text (textarea)
- **Jurisdiction** — Optional jurisdiction-specific note
- **Tags** — Comma-separated tags for organization

**Save:** Adds to library immediately

### Clause Cards

#### Display Format
Each clause shows:
- **Title** — Clause name
- **Type badge** — Color-coded type
- **Preview** — First portion of content (truncated)
- **Jurisdiction** — If specified
- **Date added**

#### Clause Actions
- **Expand/Collapse** — View full content
- **Copy** — Copy-to-clipboard button
  - Shows "Copied!" confirmation for 2 seconds
  - Ready to paste into documents
- **Use in draft** — Quick action to insert into draft
- **Add to matter** — Link to specific matter

#### Expanded View
- Full clause content displayed
- Editable (can update text)
- Jurisdiction note (if any)
- Tags display
- Copy button
- Delete option

#### Statistics
- Total clause count
- Count by type display (at top)
- Percentage/distribution if many clauses

---

## 📊 Analytics & Reporting

**URL:** `/analytics`

### Purpose
Firm-wide business intelligence. Track revenue, utilization, matter distribution, and practice area performance.

### KPI Cards (Top Row)

Five key performance indicators:
1. **Revenue (6mo)** — Total billable revenue last 6 months (formatted currency)
2. **Billable Hours** — Total billable hours across all matters
3. **Active Matters** — Count of currently active matters
4. **Clients** — Count of unique clients
5. **Pending Intakes** — Count of potential new matters

Each card shows:
- Icon (💰, ⏱, ⚖️, 👤, 📋)
- Value in large font
- Color-coded background (green, navy, blue, purple, amber)
- Label description

### Utilization Rate Banner

**Prominent section showing:**
- **Billable Utilization Rate** — Percentage
- **Circular progress indicator** — Visual gauge
- **Interpretation:**
  - "Excellent — above industry benchmark" (≥75%)
  - "Good — near industry benchmark" (60-74%)
  - "Below benchmark — review time capture" (<60%)

**Purpose:** Quick health check on firm productivity

### Charts & Visualizations

#### 1. Revenue by Month (Bar Chart)
- X-axis: Last 6-12 months
- Y-axis: Revenue amount
- Shows trend over time

#### 2. Hours by Matter Type (Pie Chart)
- Distribution of billable hours across matter types
- Color-coded by type
- Shows percentage breakdown

#### 3. Matter Status Distribution (Pie Chart)
- Open, Active, In Progress, Closed, On Hold
- Color-coded status
- Count display

#### 4. Top Matters Table
Shows highest-revenue matters:
| Column | Data |
|--------|------|
| Matter Name | Clickable link |
| Client | Client name |
| Hours | Total hours logged |
| Revenue | Calculated revenue |
| Status | Current status |

### Export Report Button
- Generates PDF or CSV report
- Includes all charts and KPIs
- Professional formatting
- Ready for stakeholder distribution

---

## 📋 Intake Management

**URL:** `/intake`

### Purpose
Capture new potential clients and matters. Qualification form and intake workflow.

### New Intake Form
- **Client name**
- **Contact information** (email, phone)
- **Matter type** — What kind of legal work?
- **Brief description** — What do they need?
- **Conflict check** — Quick review against existing clients
- **Engagement potential** — Likelihood of retention
- **Budget estimate** — Expected engagement value

### Intake Dashboard
- **List of pending intakes**
- **Qualify/reject actions**
- **Generate engagement letter**
- **Convert to matter**
- **Track conversion rate**

---

## ⚖️ Due Diligence

**URL:** `/due-diligence`

### Purpose
Support M&A and complex due diligence processes. Organize documents, track issues, and generate findings reports.

### Features
- **Document upload and indexing**
- **Issue tracking** — Identified findings
- **Risk assessment** — Category and severity
- **Data room management** — Organize documents hierarchically
- **Report generation** — Findings and recommendations
- **Timeline tracking** — Key dates and milestones
- **Stakeholder collaboration** — Assign tasks

### Workflow
1. Create due diligence project
2. Upload documentation/materials
3. AI analyzes documents for issues
4. Issues displayed in dashboard
5. Team reviews and assigns follow-ups
6. Generate due diligence report

---

## ⚔️ Litigation Support

**URL:** `/litigation`

### Purpose
Manage litigation matters with specialized tools. Case timelines, opposition research, document management, discovery support.

### Key Features
- **Case timeline** — Chronological view of key dates
- **Opposition research** — Research opposing party
- **Discovery management** — Organize and search discovery documents
- **Motion tracking** — Monitor filed motions and responses
- **Deposition prep** — Organize deposition materials
- **Evidence organization** — Tag and categorize evidence
- **Damages calculation** — Calculate potential awards/damages
- **Cost-benefit analysis** — Analyze settlement vs. trial

### User Interface
- **Timeline view** at top
- **Document repository** for discovery
- **Issue tracker** for motion practice
- **Checklist** for case management tasks

---

## 🔄 Workflows

**URL:** `/workflows`

### Purpose
Automate repetitive legal processes. Create workflow templates and automate multi-step tasks.

### Features
- **Pre-built templates** for common workflows:
  - Client onboarding
  - Contract review process
  - Intake to matter conversion
  - Time entry to invoice
  - Document upload to obligation extraction

- **Workflow builder** — Create custom workflows
- **Trigger-based automation** — What starts the workflow?
- **Task queue** — Auto-generate tasks for team
- **Approval workflow** — Route for review/approval
- **Status tracking** — Monitor progress through workflow

### Workflow Actions
- Create/edit workflows
- Activate/deactivate
- View active workflows
- Monitor task queue
- See completion status

---

## 💾 Knowledge Base

**URL:** `/knowledge-base`

### Purpose
Firm-wide searchable legal knowledge repository. Build institutional knowledge and ensure consistency.

### Content Types
- **Legal articles** — Practice area guides
- **Precedent documents** — Example contracts, motions, etc.
- **FAQs** — Common questions and answers
- **Checklists** — Task checklists for common matters
- **Playbooks** — Procedures for common workflows
- **Client-facing materials** — Guides and documents

### Knowledge Base Features

#### Search
- Full-text search across all content
- Filter by content type, practice area, jurisdiction
- AI-powered semantic search (find similar content)

#### Organization
- **Practice areas** — Organize by legal specialty
- **Matter types** — Group by matter category
- **Jurisdictions** — Organize by geographic area
- **Tags** — Custom tagging system

#### Create/Edit
- Rich text editor for content
- Upload attachments/precedents
- Set access level (firm-wide, department, private)
- Version control (track changes)

#### Sharing & Collaboration
- Share articles with team
- Embed in email/chat
- Print-friendly format
- Track usage metrics

---

## 🌐 Client Portal

**URL:** `/portal`

### Purpose
Secure client communication hub. Share documents, provide updates, collect information.

### Features
- **Secure document sharing** — Upload relevant documents for client
- **Status updates** — Keep clients informed on matter progress
- **Secure messaging** — Chat with client representatives
- **Document requests** — Ask client for needed information
- **File management** — Organized folder structure for client
- **Time/billing transparency** — Share billing information
- **Task assignment** — Assign tasks for client to complete
- **Deadline tracking** — Share important dates

### User Experience (Clients)
- Dedicated portal URL for each matter
- Username/password authentication
- Document download capability
- Auto-notification of updates
- Mobile-responsive design

### User Experience (Attorneys)
- Upload documents to specific clients
- Send messages
- Track client responses
- Export portal activity for audit

---

## ⚙️ Settings & Audit

**URL:** `/settings/audit`

### Purpose
Compliance tracking and firm administration. Full audit trail of all system activity.

### Audit Log Features

#### Logged Events
- **User actions:**
  - Login/logout
  - Document upload/download
  - Matter creation/modification
  - Time entry submission
  - Document deletion
  - Portal access

- **System events:**
  - API calls
  - Report generation
  - Batch operations
  - Integration activity

#### Log Display
For each event:
- **User** — Who performed action
- **Action** — What was done
- **Resource type** — What was affected (Document, Matter, TimeEntry, etc.)
- **Resource ID** — Specific item accessed
- **Timestamp** — Exact date/time
- **IP address** — Where action came from
- **Status** — Success/failure

#### Filtering & Search
- Filter by date range
- Filter by user
- Filter by action type
- Filter by resource type
- Search by resource ID
- Export to CSV/PDF

#### Compliance Features
- **24+ month retention** — Long term audit trail
- **Immutable logs** — Cannot be edited/deleted
- **Tamper detection** — Logs can't be modified
- **Admin visibility** — Firm admins see all activity
- **Reports** — Generate compliance reports

#### Use Cases
- **Regulatory compliance** — Show proof of access controls
- **Investigate issues** — Who made what changes when?
- **Security review** — Detect unauthorized access
- **Billing accuracy** — Verify time entries
- **Data retention** — Meet legal holds

---

## 🔗 Cross-Feature Workflows

### Integrated User Journeys

#### Journey 1: Document Upload → Analysis → Matter → Billing
1. Upload contract to `/documents`
2. View AI analysis (risk score, obligations, parties)
3. Link to matter in `/matters`
4. Create deadline from document dates
5. Log time reviewing → `/billing`
6. Generate billing narrative
7. Create invoice

#### Journey 2: Matter Creation → Research → Draft → Deadline
1. Create new matter → `/matters`
2. Ask legal question → `/research`
3. Generate engagement letter → `/drafts`
4. Set deadline from research findings → `/matters/[id]`
5. Monitor deadline countdown → `/dashboard`

#### Journey 3: Intake → Matter → Project → Delivery
1. Capture new client → `/intake`
2. Convert to matter → `/matters`
3. Create workflow for client → `/workflows`
4. Share progress → `/portal`
5. Generate final report → `/analytics`
6. Send via email/download → `/drafts`

#### Journey 4: Due Diligence → Document Organization → Report
1. Create DD project → `/due-diligence`
2. Upload documents
3. AI identifies issues
4. Track in workflow → `/workflows`
5. Generate DD report
6. Share findings → `/portal`

---

## 🎯 Quick Reference: URL Map

| Feature | URL | Purpose |
|---------|-----|---------|
| Dashboard | `/dashboard` | Overview & quick actions |
| Documents | `/documents` | Upload & analyze |
| Document Detail | `/documents/[id]` | Full analysis + Q&A |
| Document Compare | `/documents/compare` | Side-by-side comparison |
| Legal Research | `/research` | Jurisdiction-specific research |
| Matters | `/matters` | Manage cases/matters |
| Matter Detail | `/matters/[id]` | Full matter details |
| Drafts | `/drafts` | Generate legal documents |
| Billing | `/billing` | Time logging & invoicing |
| Analytics | `/analytics` | Reports & KPIs |
| Clause Library | `/clause-library` | Reusable clause database |
| Intake | `/intake` | New client capture |
| Due Diligence | `/due-diligence` | DD project management |
| Litigation | `/litigation` | Litigation case tools |
| Workflows | `/workflows` | Process automation |
| Knowledge Base | `/knowledge-base` | Firm knowledge repository |
| Client Portal | `/portal` | Client communication |
| Settings Audit | `/settings/audit` | Compliance logging |

---

## 💡 Feature Highlights & Benefits

### AI-Powered Analysis
- Document risk scoring
- Automatic obligation extraction
- Jurisdiction-specific research
- Narrative generation for billing

### Time Savings
- 85% reduction in document review
- 3x faster legal research
- Automated billing narrative generation
- Pre-built clause library

### Revenue Optimization
- 92% improvement in billing accuracy
- 40% increase in captured billable hours
- Automated invoice generation
- Utilization rate tracking

### Compliance & Security
- Full audit trail of all actions
- User access logging
- Document versioning
- Client portal access control

### Team Collaboration
- Live activity feed
- Shared matter dashboard
- Client communication portal
- Workflow task assignment

---

## 🚀 Getting Started Tips

**For Attorneys:**
1. Start with `/documents` — Upload a contract
2. Try `/research` — Ask a legal question
3. Explore `/matters` — Create your first matter
4. Use `/billing` to log time

**For Firm Managers:**
1. Review `/analytics` — Understand firm metrics
2. Check `/dashboard` — Monitor deadlines
3. Explore `/billing` — Review time capture
4. Use `/settings/audit` — Track compliance

**For Team Leads:**
1. Set up `/clause-library` — Establish standards
2. Create `/workflows` — Automate common tasks
3. Build `/knowledge-base` — Capture institutional knowledge
4. Monitor `/dashboard` — Oversee team activity

