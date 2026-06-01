# LexAI Demo Kit - Complete Usage Guide

**Created:** April 8, 2026
**Purpose:** Comprehensive demonstration materials for showcasing LexAI features

---

## 📦 What's in This Kit

### Documentation Files:
1. **DEMO_WALKTHROUGH.md** — Step-by-step 15-20 minute demo script
2. **FEATURES_WALKTHROUGH.md** — Detailed guide to all 15 features
3. **SAMPLE_DOCUMENTS_AND_QUESTIONS.md** — Documents, questions, and use cases *(this file)*

### Sample Document Files (in `/samples` folder):
- `NDA_Sample.txt` — Non-Disclosure Agreement
- `SaaS_Agreement_Sample.txt` — Software-as-a-Service Agreement
- `Employment_Agreement_Sample.txt` — Employment Agreement

### Sample Data for Testing:
Ready-to-use test data for each feature

---

## 🚀 Getting Started

### Step 1: Prepare Your Environment
```bash
# Clone/open the project
cd c:\Users\spars\OneDrive\Desktop\lwaer

# Install dependencies
npm install

# Start development server
npm run dev

# Open browser to http://localhost:3000
```

### Step 2: Choose Your Demo Path

#### Option A: Full Product Demo (20 minutes)
Follow: `DEMO_WALKTHROUGH.md` → Sections 1-8

#### Option B: Feature Deep Dive (15 minutes per feature)
Choose feature from: `FEATURES_WALKTHROUGH.md`

#### Option C: Use Case Demo (30 minutes)
Pick a use case from this document and follow scenario

---

## 📄 How to Use Sample Documents

### For Document Intelligence Testing

**Three sample documents provided:**

#### 1. NDA_Sample.txt
- **What it shows:** Confidentiality obligations, risk areas
- **Upload method:**
  1. Go to `/documents`
  2. Drag NDA_Sample.txt to upload zone (or copy content)
  3. AI will analyze automatically

- **Example questions to ask:**
  - "What are the confidentiality obligations?"
  - "How long does this NDA last?"
  - "What information is excluded?"
  - "What is the governing law?"

- **What AI should find:**
  - Duration: 3 years + 2 year survival
  - Parties: ABC Technology Corporation, XYZ Consulting
  - Risk: Returns/destruction required, 10-day deadline
  - Relief: Risk score ~35/100 (Moderate)

#### 2. SaaS_Agreement_Sample.txt
- **What it shows:** Service terms, SLAs, fees, limitations
- **Upload and ask:**
  - "What is the monthly cost?"
  - "What is the uptime guarantee?"
  - "What is the liability cap?"
  - "How quickly does support respond?"

- **What AI should find:**
  - Fees: $5,000/month + $15,000 setup
  - Uptime: 99.5% guaranteed
  - Support: 4 business hours response
  - Liability: Capped at 12 months fees
  - Risk score ~50/100 (Moderate)

#### 3. Employment_Agreement_Sample.txt
- **What it shows:** Compensation, equity, non-compete, severance
- **Upload and ask:**
  - "What is the base salary?"
  - "What equity does the employee get?"
  - "What is the non-compete period?"
  - "What severance is provided?"

- **What AI should find:**
  - Salary: $250,000/year
  - Equity: 5,000 RSUs (4-year vest, 1-year cliff)
  - Non-Compete: 12 months, worldwide
  - Severance: 6 months salary if terminated without cause
  - Risk score ~45/100 (Moderate)

### Converting to PDF

To test with actual PDF files:
1. Open .txt files in Word
2. Save as PDF
3. Upload PDF to LexAI

---

## ❓ Example Questions & Responses

### For Document Intelligence

**Question: "What are the key obligations?"**
Expected response identifies:
- Who must do what
- By when
- Consequences of non-compliance

**Question: "What is the governing law?"**
Expected response shows jurisdiction and any forum selection

**Question: "What are the payment terms?"**
Expected response includes:
- Payment amount
- Due date
- Late payment consequences

### For Legal Research

**Question: "What are the requirements for enforcing a non-compete in New York?"**
Expected AI will provide:
- Legal standard for enforceable non-competes
- Recent case law developments
- Counterarguments to enforceability
- Recommended statute of limitations

**Question: "What is the statute of limitations for breach of contract in federal court?"**
Expected AI will provide:
- Federal contract law rules
- State law variations (if applicable)
- Case citations
- Exceptions and tolling

### For Billing

**Vague entry:**
- Input: "Document review"
- Expected AI narrative: "Comprehensive review of [X] documents, identified key terms, prepared summary memo"

**Detailed entry:**
- Input: "Reviewed SaaS agreement with focus on liability caps, uptime SLAs, and data protection provisions. Prepared redline with market-standard alternatives. Met with client to discuss risk allocation."
- Expected AI narrative: Already good - minimal changes needed

---

## 🎬 Demo Scenarios

### Scenario 1: Contract Risk Review (10 minutes)

**Setup:**
1. Upload NDA_Sample.txt to `/documents`
2. Wait for AI analysis

**Demo Flow:**
- "Here's a document we received from a vendor"
- Show risk score and AI analysis
- Ask question: "What are the key risks?"
- Show extracted obligations
- Compare to clause library standard
- Generate redline version in `/drafts`

**Results:**
- Risk identified: unusual 5-year term
- Recommendation: reduce to 3 years
- Time saved: 2 hours vs. manual review

---

### Scenario 2: SaaS Contract Negotiation (8 minutes)

**Setup:**
1. Upload SaaS_Agreement_Sample.txt
2. Ask: "What is the SLA guarantee?"

**Demo Flow:**
- "We received this vendor SaaS agreement"
- Show AI identified: 99.5% uptime
- Research: "What is market standard for SaaS uptime?"
- Negotiate: "Our standard is 99.9%"
- Generate revised clause in `/drafts`
- Track in `/matters` as approval item

**Results:**
- Requirement identified: need 99.9% not 99.5%
- Market research completed
- New clause drafted in 5 minutes

---

### Scenario 3: Employment Offer Process (12 minutes)

**Setup:**
1. Create new matter: "Onboarding - John Smith, Senior Engineer"
2. Upload employment agreement
3. Ask: "What is the equity vesting?"

**Demo Flow:**
- "We're making an offer and need to understand equity terms"
- AI shows: 4-year vest with 1-year cliff
- Research: "Are these standard in tech?"
- Generate engagement letter in `/drafts`
- Create calendar reminders for cliff dates in `/matters`
- Set up time tracking for on-boarding in `/billing`

**Results:**
- Equity vesting understood and documented
- Engagement letter created
- Calendar reminders set automatically

---

### Scenario 4: Matter Tracking Workflow (15 minutes)

**Setup:**
1. Create matter: "ABC Corp - Contract Negotiation"
2. Upload 3 sample documents
3. Set deadlines

**Demo Flow:**
- Show `/dashboard`: matter appears with deadlines
- Upload NDA: AI extracts "30 days to return" obligation
- Create deadline: "Sign-off deadline - Feb 15"
- Research: "What are standard negotiation periods?"
- Log time: "Initial contract review - 2.5 hours"
- Generate invoice: Show billable entry

**Results:**
- Matter centralized on dashboard
- All deadlines tracked
- Time captured and billable
- Invoicing ready to generate

---

### Scenario 5: Billing Accuracy Review (8 minutes)

**Setup:**
Have 5-10 sample time entries ready to log

**Demo Flow:**
1. Log entry 1: "contract review" (vague)
   - Show AI write-off risk flag
   - Generate narrative automatically

2. Log entry 2: "Legal research on non-competes" (vague)
   - Show flag
   - Generate narrative

3. Log entry 3: Detailed entry (already good)
   - Show no flag
   - Approve as-is

4. Run write-off analysis
   - Show entries flagged
   - Show expected cost savings
   - Calculate utilization rate

**Results:**
- $2,500 in flagged entries reviewed
- Narratives generated for 4 entries
- Utilization improved from 65% to 78%

---

## 📊 Expected AI Responses

### For Document Analysis

**Risk Score Interpretation:**
- 0-30: Low risk (green)
- 31-60: Moderate risk (amber)
- 61-100: High risk (red)

**Obligation Extraction:**
Should identify:
- Who: Which party
- What: Specific obligation
- When: Deadline/timing
- Consequence: What happens if violated

**Party Identification:**
- Legal entity names
- Roles (Buyer, Seller, Provider, Client, Employer, Employee)
- Jurisdiction of entity (if specified)

### For Legal Research

**Citations Format:**
- Case name: [Full case name]
- Citation: [Format: volume reporter page]
- Relevance: [Explanation of how case applies]

**Counterarguments:**
- Alternative interpretation
- Opposing party's position
- Exceptions that might apply
- Risks to your position

---

## 🎓 Training Materials

### For Attorneys
- Start with Document Intelligence to see AI analysis capability
- Then try Legal Research to understand jurisdiction-specific responses
- Then Draft Generation to see how AI creates documents

### For Firm Managers
- Start with Analytics to see firm KPIs
- Then Billing to understand time capture and write-off risk
- Then Matters to see overall matter tracking

### For Paralegals
- Start with Document Management to learn upload/organization
- Then Clause Library to learn reusable clauses
- Then Workflows to see automation

---

## 🔧 Troubleshooting

### Document Upload Issues
**Problem:** "File too large"
- **Solution:** Sample files are all <50KB, should work fine
- **If persists:** Check browser console for errors

**Problem:** "Format not supported"
- **Solution:** Ensure files are .txt or .pdf
- **Convert:** Open in Word, save as PDF if needed

### AI Analysis Not Appearing
**Problem:** "Loading indefinitely"
- **Solution:** Check API connectivity (Anthropic/OpenAI)
- **Check:** .env file has correct API keys
- **Retry:** Refresh page and try again

### Research Taking Too Long
**Problem:** "Research query seems stuck"
- **Solution:** Some queries take 60+ seconds
- **Try:** Simplify the question
- **Check:** Internet connection quality

---

## 📈 Demo Metrics to Track

When demonstrating, track:

| Metric | What to Show | Why |
|--------|-------------|-----|
| Time Saved | "Manual review would take 2 hours" | ROI highlight |
| Accuracy | "Risk score exactly matched lawyer's assessment" | AI reliability |
| Completeness | "Identified all 7 key obligations" | Thoroughness |
| Consistency | "Each document analyzed same way" | Enterprise quality |
| Speed | "Analysis complete in 45 seconds" | Efficiency |

---

## 💡 Talking Points by Role

### For Attorneys
- "This saves me 2-3 hours per contract review"
- "Risk score helps me prioritize what to focus on"
- "I can ask specific legal questions instead of researching all day"
- "AI narratives improve my billing descriptions"

### For Partners
- "Attorneys can handle 40% more matters"
- "Billing accuracy up 92%"
- "Time capture improved 40%"
- "Competitive advantage vs. other firms"

### For Clients
- "Your matter is organized and tracked"
- "Deadlines won't slip through the cracks"
- "Professional billing with clear descriptions"
- "Faster turnaround on research and drafts"

---

## 📞 Quick Reference

### URLs for Each Feature
| Feature | URL | Sample Document |
|---------|-----|-----------------|
| Document Intelligence | `/documents` | NDA_Sample.txt |
| Legal Research | `/research` | Use Sample Qs |
| Matters | `/matters` | Create new |
| Drafts | `/drafts` | Generate |
| Billing | `/billing` | Log time entries |
| Clause Library | `/clause-library` | Add standards |
| Anal Analytics | `/analytics` | View KPIs |

### Sample Question Directory

#### Contract Questions
- NDA: "What is confidentiality period?"
- SaaS: "What is liability cap?"
- Employment: "What is non-compete?"

#### Legal Research Questions
- "What is statute of limitations?" [topic] [jurisdiction]
- "Can [action] be enforced?" [jurisdiction]
- "What are requirements for [legal concept]?" [jurisdiction]

---

## ✅ Pre-Demo Checklist

- [ ] Dev server running (`npm run dev`)
- [ ] Sample documents in place (`/samples` folder)
- [ ] Sample matter created in database
- [ ] API keys configured (.env file)
- [ ] Browser cleared of cache
- [ ] Screenshots/recordings saved (for backup)
- [ ] Notes prepared with key questions
- [ ] Test data loaded (sample matters/documents)
- [ ] Backup demo materials printed

---

## 📝 Post-Demo Notes Template

```
Demo Date: ________________
Audience: ________________
Duration: ________________

Features Demonstrated:
- [ ] Dashboard
- [ ] Document Intelligence
- [ ] Legal Research
- [ ] Draft Generation
- [ ] Billing
- [ ] Others: ________________

Key Reactions:
- Positive: ________________
- Questions: ________________
- Concerns: ________________

Follow-up Needed:
- [ ] Email info
- [ ] Schedule trial
- [ ] Technical questions
- [ ] Pricing discussion

Next Steps:
_______________________________
_______________________________
```

---

## 🎯 Success Metrics

**Demo is successful if:**
- ✅ AI correctly identified document risks
- ✅ Legal research returned relevant citations
- ✅ Billing narrative was professional
- ✅ Draft was usable without major changes
- ✅ Audience understood value proposition
- ✅ At least one prospect moved to trial

---

## 📚 Additional Resources

For more information:
- Full docs: FEATURES_WALKTHROUGH.md
- Demo script: DEMO_WALKTHROUGH.md
- Questions: SAMPLE_DOCUMENTS_AND_QUESTIONS.md
- Code: /app directory

---

**Ready to demo? Start with DEMO_WALKTHROUGH.md → Section 1**

