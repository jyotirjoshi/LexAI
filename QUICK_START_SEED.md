# ⚡ Quick Start: Seed Demo Database

**30-Second Setup Guide**

---

## 🎯 3 Simple Steps

### Step 1: Run seed script
```bash
npm run db:seed
```

### Step 2: Start the app
```bash
npm run dev
```

### Step 3: Login
```
Email: demo@lexai.com
Password: Demo@1234
```

---

## ✅ What Gets Created

### 3 Demo Users:
- **Admin** - demo@lexai.com
- **Attorney** - james.mitchell@lexai.com
- **Paralegal** - sarah.johnson@lexai.com
- **All passwords:** Demo@1234

### Complete Firm Setup:
- 1 Law firm (Harrison & Associates LLP)
- 3 Active clients
- 5 Matters (M&A, Litigation, Employment, Corporate, Dispute)
- 4 Documents (with AI risk scores)
- 5 Deadlines (3-14 days out)
- 5 Time entries (with billing narratives)
- 3 Drafts (legal documents)
- 4 Standard clauses
- 2 Legal research examples
- 2 Invoices
- 3 Intake forms
- Audit logs
- Knowledge base docs
- Workflows
- Everything fully connected and realistic

---

## 📊 After Seeding, You'll See:

**Dashboard:**
- 5 active matters at a glance
- 5 urgent deadlines (red/amber alerts)
- 11.5 hours billed this month
- 4 documents analyzed

**Documents:**
- All with risk scores and AI analysis
- Summaries, parties identified, key terms extracted

**Research:**
- 2 completed legal research queries with citations

**Billing:**
- Time entries with professional narratives
- Invoice examples (1 paid, 1 sent)

**And much more...**

---

## 🚫 Troubleshooting

**"Can't connect to database"**
- Check .env DATABASE_URL is set
- Get fresh URL from Supabase dashboard

**"Tables don't exist"**
- Run: `npx prisma migrate deploy`
- Then: `npm run db:seed`

**"Already exists" error**
- Script uses upsert, so it's safe to re-run
- Or delete demo data manually in Supabase and try again

---

## 📚 More Info

- Full guide: `SEEDING_GUIDE.md`
- Feature explanations: `EACH_FEATURE_EXPLAINED.md`
- Demo walkthrough: `DEMO_WALKTHROUGH.md`
- Demo questions: `SAMPLE_DOCUMENTS_AND_QUESTIONS.md`

---

**That's it! You now have a complete demo environment ready to show.**

Go to http://localhost:3000 and login to explore all features with real data!

