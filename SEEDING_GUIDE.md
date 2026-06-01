# 🌱 LexAI Demo Database Seeding Guide

**Complete instructions to seed your Supabase database with demo data**

---

## 📋 What Gets Seeded

The enhanced seed script creates:

### Users (3):
- ✅ **Admin:** demo@lexai.com (Demo@1234) - Full access
- ✅ **Attorney:** james.mitchell@lexai.com (Demo@1234) - Can work on matters
- ✅ **Paralegal:** sarah.johnson@lexai.com (Demo@1234) - Support role

### Firm:
- ✅ **Harrison & Associates LLP** - Demo law firm with New York jurisdiction

### Core Data:
- ✅ **5 Matters** - Various types (M&A, Litigation, Employment, Corporate, Contract Dispute)
- ✅ **3 Clients** - Corporate clients linked to matters
- ✅ **4 Documents** - With AI analysis (risk scores, summaries, parties identified)
- ✅ **5 Deadlines** - Ranging from 3-14 days out (various priorities)
- ✅ **5 Time Entries** - With AI-generated billing narratives
- ✅ **3 Drafts** - Asset Purchase Agreement, Demand Letter, Employment Agreement
- ✅ **4 Standard Clauses** - Indemnification, Non-Compete, Limitation of Liability, Governing Law
- ✅ **2 Legal Research Queries** - With answers and citations
- ✅ **2 Invoices** - One sent, one paid
- ✅ **3 Intakes** - New potential clients at various stages
- ✅ **4 Audit Logs** - Document/matter/time entry actions
- ✅ **2 Knowledge Documents** - Firm knowledge base articles
- ✅ **1 Litigation Case** - With case facts and strategy
- ✅ **1 Due Diligence Project** - M&A due diligence tracking
- ✅ **2 Workflows** - Auto-engagement letter, auto-invoice

---

## 🚀 How to Seed the Database

### Option 1: Using npm script (Recommended)

```bash
cd /path/to/lwaer
npm run db:seed
```

**What happens:**
- Connects to Supabase via DATABASE_URL in .env
- Creates all demo data
- Shows completion summary
- Displays login credentials

### Option 2: Using tsx directly

```bash
cd /path/to/lwaer
npx tsx prisma/seed.ts
```

### Option 3: Using Prisma CLI

```bash
cd /path/to/lwaer
npx prisma db seed
```

---

## 🔧 Prerequisites

### 1. Environment Variables (.env file)
Make sure these are set:

```env
# From Supabase
DATABASE_URL="postgresql://postgres.YOUR_PROJECT_REF:YOUR_PASSWORD@aws-0-YOUR-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT_REF.supabase.co:5432/postgres"
NEXT_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# NextAuth
NEXTAUTH_SECRET="lexai-super-secret-key-change-in-production-2024"
NEXTAUTH_URL="http://localhost:3000"

# AI API keys (for later use)
AI_API_KEY="your-key-here"
```

### 2. Database Migrations Applied
```bash
npx prisma migrate deploy
```

### 3. Dependencies Installed
```bash
npm install
```

---

## ✅ Step-by-Step Instructions

### Step 1: Verify .env file
```bash
# Check DATABASE_URL is set
cat .env | grep DATABASE_URL
```

Should show a valid Supabase connection string.

### Step 2: Run migrations
```bash
npx prisma migrate deploy
```

Creates all tables in Supabase.

### Step 3: Run seed
```bash
npm run db:seed
```

Output should look like:
```
🌱 Seeding LexAI database with comprehensive demo data...

✓ Firm: Harrison & Associates LLP
✓ Admin User: demo@lexai.com (Password: Demo@1234)
✓ Attorney: james.mitchell@lexai.com
✓ Paralegal: sarah.johnson@lexai.com
✓ Created 3 clients
✓ Created 5 matters
✓ Created 4 documents with AI analysis
✓ Created 5 deadlines
... (more items)

✨ DATABASE SEEDED SUCCESSFULLY!

📊 Summary:
  • Firm: Harrison & Associates LLP
  • Users: 3
  • Clients: 3
  • Matters: 5
  ... (full summary)

🔐 Login Credentials:
  Email: demo@lexai.com
  Password: Demo@1234
```

### Step 4: Start the app
```bash
npm run dev
```

Open http://localhost:3000

### Step 5: Login
- Email: `demo@lexai.com`
- Password: `Demo@1234`

---

## 🎯 What You'll See After Seeding

### Dashboard
- 5 active matters
- 5 upcoming deadlines (3 high priority, 2 medium)
- 11.5 hours logged this month
- 4 documents processed

### Documents Section
- 4 documents with risk scores (35, 58, 72, 45)
- AI-generated summaries for each
- Parties and key terms identified

### Matters
- TechCorp Acquisition (M&A, $45M)
- Riverside Property Litigation (Eminent Domain)
- NovaPharma Employment Agreements
- DataVault License Dispute
- GDPR Compliance Audit

### Billing
- 5 time entries with professional narratives
- 1 entry flagged as billed
- 2 invoices (1 sent, 1 paid)
- Ready for write-off review

### Research
- 2 completed research queries with citations
- Example topics on non-competes and statute of limitations

### Clauses
- 4 standard clauses (Indemnification, Non-Compete, Limiting Liability, Governing Law)
- Can search and copy immediately

### Intakes
- 3 new prospects at various qualification stages
- High/Medium/Low priority

### Audit Log
- 4 logged actions (document upload, matter creation, time entry, download)
- Tracks user, action, timestamp

---

## 🔄 Refreshing Demo Data

### To Clear and Re-seed:

```bash
# Option 1: Full reset (careful!)
npx prisma migrate reset
# This will:
# - Drop the schema
# - Run migrations
# - Run seed

# Option 2: Clear just demo data (safer)
# Via Supabase Dashboard:
# - Go to SQL Editor
# - Run: DELETE FROM "Firm" WHERE id = 'demo-firm-001'
# Then re-run: npm run db:seed
```

### To Add More Demo Data:
Edit `prisma/seed.ts` and add more:
- Matters: Add to `matters` array
- Users: Add to `prisma.user.upsert()`
- Documents: Add to `documents` array
- Time entries: Add to `timeEntries` array

Then run: `npm run db:seed`

---

## 🐛 Troubleshooting

### Error: "Can't reach database server"
```
❌ Error connecting to database
Solution: Check DATABASE_URL in .env
- Copy fresh from Supabase dashboard
- Reconnect to Supabase if needed
```

### Error: "Tables don't exist"
```
❌ Prisma schema doesn't match database
Solution: Run migrations first
npx prisma migrate deploy
```

### Error: "Unique constraint violation"
```
❌ Data already exists
Solution: The seed script uses `upsert` so it should be safe
- If error persists, check Supabase dashboard for existing data
- Delete demo-firm-001 entries if needed
```

### Error: "Authentication failed"
```
❌ Can't authenticate to Supabase
Solution:
- Check SUPABASE_SERVICE_ROLE_KEY if using authenticated connection
- Ensure DATABASE_URL password is correct
- Check Supabase project settings
```

### Seed runs but no data appears
```
❌ Data created but not visible
Solution:
- Check Supabase dashboard: Data > Tables
- Verify demo-firm-001 exists
- Check if correct database selected
- Refresh page in UI
```

---

## 📊 Seed Data Summary

| Type | Count | Details |
|------|-------|---------|
| Firm | 1 | Harrison & Associates LLP |
| Users | 3 | Admin, Attorney, Paralegal |
| Clients | 3 | Corporate entities |
| Matters | 5 | Various practice areas |
| Documents | 4 | With risk scores and analysis |
| Deadlines | 5 | Ranging 3-14 days |
| Time Entries | 5 | With billing narratives |
| Drafts | 3 | Various document types |
| Clauses | 4 | Standard firm clauses |
| Research Queries | 2 | With citations |
| Invoices | 2 | Draft and Sent status |
| Intakes | 3 | New prospects |
| Audit Logs | 4 | Action tracking |
| Knowledge Docs | 2 | Firm knowledge base |
| Litigation Cases | 1 | With strategy |
| DD Projects | 1 | M&A due diligence |
| Workflows | 2 | Automation templates |
| **TOTAL** | **50+** | **Complete demo environment** |

---

## 🎓 Next Steps After Seeding

1. **Login** with demo@lexai.com / Demo@1234
2. **Explore Dashboard** - See all matters and deadlines
3. **Upload a Document** - See AI analysis work
4. **Try Legal Research** - Ask about NY non-competes
5. **Generate a Draft** - Create an engagement letter
6. **Log Time** - See AI improve your billing narrative
7. **Check Analytics** - View firm metrics
8. **Try Workflows** - See automation in action

---

## 📝 Custom Seeding

To add your own demo data, edit `prisma/seed.ts`:

### Add a Matter:
```typescript
const matter = await prisma.matter.create({
  data: {
    title: 'Your Matter Title',
    type: 'LITIGATION',
    clientName: 'Client Name',
    status: 'ACTIVE',
    jurisdiction: 'New York',
    firmId: firm.id,
    assignedTo: adminUser.id,
  },
});
```

### Add a Document:
```typescript
const doc = await prisma.document.create({
  data: {
    filename: 'contract.pdf',
    originalName: 'My Contract.pdf',
    mimeType: 'application/pdf',
    size: 100000,
    summary: 'Contract summary here',
    riskScore: 45,
    matterId: matter.id,
    uploadedBy: adminUser.id,
  },
});
```

Then run: `npm run db:seed`

---

## ✨ You're All Set!

Your Supabase database is now populated with realistic legal firm demo data.

**Next:** Start the app and login to see everything in action!

```bash
npm run dev
# Visit http://localhost:3000
# Login: demo@lexai.com / Demo@1234
```

