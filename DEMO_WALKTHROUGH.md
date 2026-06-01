# LexAI v2 - Complete Demo Walkthrough

**Duration:** 15-20 minutes
**Target Audience:** Law firms, legal tech investors, senior attorneys
**Objective:** Showcase AI-powered legal practice management capabilities

---

## 🎯 Pre-Demo Setup

1. **Start the application:**
   ```bash
   npm run dev
   ```
   - Open http://localhost:3000 in browser
   - Have test user account ready or use sample credentials

2. **Test environment:**
   - Ensure database is seeded with sample data (matters, documents, deadlines)
   - Test PDFs/DOCX files available for upload demo
   - Anthropic/OpenAI API keys configured

3. **Browser setup:**
   - Full screen, zoom at 100%
   - Disable notifications
   - Close unnecessary tabs

---

## 📱 Section 1: Landing Page (2 minutes)

### Start Here
- **URL:** http://localhost:3000
- **Show:** Impressive hero section with LexAI branding

### Key Discussion Points:
1. **Hero Section**
   - "AI-Powered Legal Practice Management"
   - Emphasize transformation narrative: "Analyze documents, research case law, draft agreements, manage matters"

2. **Call-to-Action**
   - Show "Start Free Trial" and "Sign In" buttons
   - Mention: "No credit card required. Free 14-day trial."

3. **Key Features Overview** (Scroll down)
   - **Document Intelligence:** "Upload PDFs and DOCX files for instant AI analysis"
   - **Legal Research:** "Ask jurisdiction-specific legal questions"
   - **Draft Generation:** "Generate professional contracts, briefs, NDAs"
   - **Matter & Deadline Management:** "Cascade deadline intelligence with automated alerts"
   - **Billing & Time Capture:** "AI-generated billing narratives, write-off risk tracking"

4. **Stats Section**
   - "85% Reduction in document review time"
   - "3x Faster legal research"
   - "92% Billing accuracy improvement"
   - "40% Increase in billable hours captured"

### Navigation:
➡️ Click **"Sign In"** button or go to http://localhost:3000/login

---

## 🔐 Section 2: Authentication (1 minute)

### Login
- **Show:** Modern, clean login form
- Enter test credentials (pre-configured account)
- Highlight: Professional authentication UI with firm branding potential

### Post-Login:
- Automatic redirect to dashboard
- Note: "Next-Auth integration for enterprise SSO ready"

---

## 📊 Section 3: Dashboard Overview (2-3 minutes)

### URL: http://localhost:3000/dashboard

### Key Metrics Display:
Show the stats grid at top:
1. **Active Matters** - Direct link to matters management
2. **Deadlines This Week** - Color-coded urgency (amber/red if urgent)
3. **Hours This Month** - Billing aggregation
4. **Documents Processed** - Volume tracking

### Upcoming Deadlines Section:
- **Show countdown badges:** "3d" (days until deadline)
- **Color coding:** Red for urgent (<3 days), amber for normal
- **Detail display:** Matter name, deadline title, priority level, relative date
- **Interaction:** Click to drill into specific deadline

### Quick Actions Panel:
- Upload Document
- Legal Research
- Generate Draft
- Log Time
- New Matter
**Mention:** "One-click access to core workflows"

### Recent Matters Table:
- Matter name → clickable for details
- Client name
- Matter type (Contract Review, Litigation, etc.)
- Status (ACTIVE, IN_PROGRESS, OPEN)
- Last updated timestamp

### Live Activity Feed:
- **Shows:** Recent user actions across the firm
- **Displays:** Action type, resource type, timestamp
- **Purpose:** "Team visibility and collaboration tracking"

---

## 📄 Section 4: Document Intelligence (3-4 minutes)

### URL: http://localhost:3000/documents

### Introduction:
> "This is where legal documents meet AI. Upload any contract, agreement, or legal document – our AI instantly analyzes it for risk, extracts key information, and makes it searchable."

### Demo Flow:

#### 1. **Upload Zone**
   - Show drag-and-drop interface
   - "Drop files here or click to browse"
   - Supports: PDF, DOCX (up to 10MB)

#### 2. **Upload a Test Document**
   - Drag or select a PDF/DOCX contract
   - **During upload, narrate:**
     - "Extracting text..."
     - "AI analysis complete!"

#### 3. **Risk Analysis**
   - **Show risk score badge:** e.g., "45/100" with color coding
     - Green (0-30): Low Risk
     - Amber (31-60): Moderate
     - Red (61-100): High Risk
   - **Mention:** "AI identifies risky clauses, unusual terms, missing standard provisions"

#### 4. **Document Card Display**
   - File name and size
   - Summary preview (truncated)
   - Risk score with visual progress bar
   - Associated matter (if linked)
   - Upload date

#### 5. **Filter & Organize**
   - Show filter buttons: "All | High Risk | Moderate | Low Risk"
   - Demo filtering to show risk-based organization
   - **Mention:** "Helps teams prioritize risky documents for review"

#### 6. **Click into a Document**
   - Navigate to: http://localhost:3000/documents/[id]
   - **Show document view features:**
     - Full text display
     - AI-extracted key information:
       - Parties involved
       - Key dates and deadlines
       - Obligations and liabilities
       - Risk summary
     - Clauses extraction
     - Q&A capability (ask questions about the document)
   - **Mention:** "Ask 'What are the termination clauses?' or 'Are there non-compete restrictions?'"

---

## 🔬 Section 5: Legal Research (3-4 minutes)

### URL: http://localhost:3000/research

### Introduction:
> "Instead of spending hours in legal research, ask LexAI a question and get instant answers with citations and case law references."

### Demo Flow:

#### 1. **Research Interface**
   - Jurisdiction dropdown (Default: New York)
   - **Show available jurisdictions:**
     - Federal courts
     - State-specific options
     - International jurisdictions
   - Large textarea for legal question input

#### 2. **Submit a Research Query**
   - **Example question:**
     - "What are the requirements for enforcing a non-compete agreement in New York?"
     - "What's the statute of limitations for contract disputes in California?"

   - **Show loading state:**
     - "Researching [Jurisdiction] law..."
     - "Analyzing case law, statutes, and precedents"

#### 3. **Research Results**
   - **Answer Section:**
     - Formatted, well-structured legal analysis
     - Multiple paragraphs with proper legal language
     - References to statutes and common law principles

   - **Case Citations:**
     - Each citation shows:
       - Case name
       - Citation reference (e.g., "123 F.3d 456")
       - Relevance explanation
     - Color-coded for easy scanning

   - **Potential Weaknesses Section:**
     - Counter-arguments
     - Alternative interpretations
     - Conditions that might affect the answer
     - **Mention:** "AI provides balanced analysis, not just one-sided advocacy"

#### 4. **Generate Research Memo**
   - Click "📄 Generate Research Memo" button
   - **Shows formatted memorandum:**
     - Professional legal memo format
     - Question restated
     - Full analysis
     - Citations organized
     - Download button to export as text
   - **Mention:** "Save time on memo writing – AI handles formatting and structure"

#### 5. **Research History**
   - Sidebar shows previous queries
   - Click to reload and view previous research
   - Timestamped for reference

### Key Talking Points:
- "Jurisdiction-specific research prevents missing local rules"
- "AI provides authoritative citations, not generic answers"
- "Counterarguments help attorneys prepare for opposing arguments"

---

## 🎯 Section 6: Quick Tour of Additional Features (2-3 minutes)

### Matters Management
- **URL:** http://localhost:3000/matters
- **Show:** Matter list with:
  - Client name
  - Matter type
  - Status
  - Urgency indicators
- **Mention:** "Central hub for matter tracking – link documents, deadlines, and time entries"

### Drafts
- **URL:** http://localhost:3000/drafts
- **Show:** Draft generation interface
- **Mention:** "Generate contracts, briefs, NDAs, and demand letters in your firm's voice"

### Billing & Time Capture
- **URL:** http://localhost:3000/billing
- **Show:** Time logging interface
- **Mention:** "Log time with AI-generated billing narratives – AI fills in details, analyzes write-off risk"

### Due Diligence
- **URL:** http://localhost:3000/due-diligence
- **Mention:** "Document review, contract analysis, and M&A preparation"

### Litigation Support
- **URL:** http://localhost:3000/litigation
- **Mention:** "Case timeline, document management, opposition research"

### Workflows
- **URL:** http://localhost:3000/workflows
- **Mention:** "Automate repetitive legal processes – templates for common workflows"

### Knowledge Base
- **URL:** http://localhost:3000/knowledge-base
- **Mention:** "Firm-wide legal knowledge repository – searchable, AI-indexable"

### Portal
- **URL:** http://localhost:3000/portal
- **Mention:** "Client portal for secure document sharing and status updates"

### Settings & Audit
- **URL:** http://localhost:3000/settings/audit
- **Mention:** "Full audit logging – compliance-ready"

---

## 💡 Section 7: Technical Highlights (2 minutes)

### Stack & Capabilities
- **Frontend:** Next.js 14 (React 18) with TypeScript
- **Backend:** Node.js with Prisma ORM
- **Database:** PostgreSQL with Prisma
- **AI Integration:**
  - Anthropic Claude API for analysis
  - OpenAI for alternative models
  - Vercel AI SDK for streaming responses
- **Authentication:** NextAuth with Prisma adapter
- **Real-time:** Redis for caching and sessions
- **UI/UX:** Tailwind CSS, Framer Motion animations
- **Search:** Full-text search ready
- **Testing:** Vitest for unit tests

### Key Features:
✅ Multi-user, multi-firm support
✅ Document upload and analysis
✅ AI-powered legal research
✅ Citation tracking and management
✅ Time and billing integration
✅ Matter lifecycle management
✅ Audit logging for compliance
✅ Responsive, modern UI
✅ Dark mode ready
✅ Mobile-first design principles

---

## 📊 Section 8: Business Value Proposition (1-2 minutes)

### ROI Metrics (from landing page):
1. **85% reduction** in document review time
2. **3x faster** legal research
3. **92% improvement** in billing accuracy
4. **40% increase** in captured billable hours

### Key Benefits:
- **Efficiency:** Reduce time on routine tasks
- **Quality:** Consistent analysis and research
- **Compliance:** Full audit trail and documentation
- **Revenue:** Capture more billable hours
- **Risk Mitigation:** Identify document risks automatically

### Use Cases Highlighted:
- Contract review and analysis
- M&A due diligence
- Litigation support
- Regulatory compliance
- Client intake and onboarding
- Knowledge management

---

## 🎬 Section 9: Call to Action (1 minute)

### Close the Demo:
1. **Return to dashboard**
2. **Summarize key capabilities:**
   - "Three core pillars: Document Analysis, Legal Research, Matter Management"
   - "Integrated workflow from intake to billing"
   - "Enterprise-grade security and scalability"

3. **Next Steps:**
   - "Request a dedicated walkthrough"
   - "Set up a trial account for your firm"
   - "Discuss custom integration options"
   - "Learn about our implementation timeline"

---

## 🔧 Demo Troubleshooting

### If Document Upload Fails:
- Check API keys (Anthropic/OpenAI)
- Verify file size (<10MB)
- Try different file format
- Check browser console for errors

### If Research Query Hangs:
- Verify API connection
- Check jurisdiction selection
- Try simpler question
- Refresh page

### If Dashboard Doesn't Load Data:
- Verify database connection
- Check auth session
- Ensure seed data exists
- Check browser console

### If Sidebar Navigation Missing:
- Verify layout component
- Check Sidebar.tsx rendering
- Clear browser cache

---

## 📝 Demo Notes Template

```
Date: ________________
Attendees: ________________
Time Spent: ________________

Highlights:
-

Questions Asked:
-

Interest Level: [High] [Medium] [Low]

Follow-up Needed:
-

Next Steps:
-
```

---

## 🎓 Training Talking Points

**For Attorneys:**
- "Reduces document review from hours to minutes"
- "Research with jurisdiction-specific accuracy"
- "Helps identify risks before they become problems"

**For Firm Managers:**
- "Track and optimize billing across all matters"
- "Automate workflow for consistency"
- "Real-time visibility into firm activity"

**For Technical Decision Makers:**
- "Enterprise-grade security (NextAuth, audit logs)"
- "Scalable architecture (PostgreSQL, Redis)"
- "Open API design for integrations"
- "Self-hosted or cloud deployment options"

---

## 📞 Contact / Follow-Up

- Demo URL: `http://localhost:3000`
- Documentation: `/README.md`
- Support: [Contact info]
- GitHub: [Repo link]

