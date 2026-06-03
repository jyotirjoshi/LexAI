-- Soft delete columns
ALTER TABLE "Matter" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Document" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- Indexes on Matter
CREATE INDEX IF NOT EXISTS "Matter_firmId_idx" ON "Matter"("firmId");
CREATE INDEX IF NOT EXISTS "Matter_status_idx" ON "Matter"("status");
CREATE INDEX IF NOT EXISTS "Matter_clientId_idx" ON "Matter"("clientId");
CREATE INDEX IF NOT EXISTS "Matter_assignedTo_idx" ON "Matter"("assignedTo");
CREATE INDEX IF NOT EXISTS "Matter_deletedAt_idx" ON "Matter"("deletedAt");
CREATE INDEX IF NOT EXISTS "Matter_createdAt_idx" ON "Matter"("createdAt");

-- Indexes on Document
CREATE INDEX IF NOT EXISTS "Document_matterId_idx" ON "Document"("matterId");
CREATE INDEX IF NOT EXISTS "Document_uploadedBy_idx" ON "Document"("uploadedBy");
CREATE INDEX IF NOT EXISTS "Document_deletedAt_idx" ON "Document"("deletedAt");
CREATE INDEX IF NOT EXISTS "Document_createdAt_idx" ON "Document"("createdAt");

-- Indexes on Client
CREATE INDEX IF NOT EXISTS "Client_firmId_idx" ON "Client"("firmId");
CREATE INDEX IF NOT EXISTS "Client_status_idx" ON "Client"("status");
CREATE INDEX IF NOT EXISTS "Client_deletedAt_idx" ON "Client"("deletedAt");

-- Indexes on TimeEntry
CREATE INDEX IF NOT EXISTS "TimeEntry_matterId_idx" ON "TimeEntry"("matterId");
CREATE INDEX IF NOT EXISTS "TimeEntry_userId_idx" ON "TimeEntry"("userId");
CREATE INDEX IF NOT EXISTS "TimeEntry_billed_idx" ON "TimeEntry"("billed");
CREATE INDEX IF NOT EXISTS "TimeEntry_date_idx" ON "TimeEntry"("date");

-- Indexes on Invoice
CREATE INDEX IF NOT EXISTS "Invoice_firmId_idx" ON "Invoice"("firmId");
CREATE INDEX IF NOT EXISTS "Invoice_matterId_idx" ON "Invoice"("matterId");
CREATE INDEX IF NOT EXISTS "Invoice_status_idx" ON "Invoice"("status");

-- Indexes on Deadline
CREATE INDEX IF NOT EXISTS "Deadline_matterId_idx" ON "Deadline"("matterId");
CREATE INDEX IF NOT EXISTS "Deadline_dueDate_idx" ON "Deadline"("dueDate");
CREATE INDEX IF NOT EXISTS "Deadline_status_idx" ON "Deadline"("status");

-- Indexes on ResearchQuery
CREATE INDEX IF NOT EXISTS "ResearchQuery_userId_idx" ON "ResearchQuery"("userId");
CREATE INDEX IF NOT EXISTS "ResearchQuery_createdAt_idx" ON "ResearchQuery"("createdAt");

-- Indexes on Draft
CREATE INDEX IF NOT EXISTS "Draft_userId_idx" ON "Draft"("userId");
CREATE INDEX IF NOT EXISTS "Draft_matterId_idx" ON "Draft"("matterId");

-- Indexes on Clause
CREATE INDEX IF NOT EXISTS "Clause_firmId_idx" ON "Clause"("firmId");

-- Indexes on Intake
CREATE INDEX IF NOT EXISTS "Intake_firmId_idx" ON "Intake"("firmId");
CREATE INDEX IF NOT EXISTS "Intake_status_idx" ON "Intake"("status");

-- Indexes on AuditLog
CREATE INDEX IF NOT EXISTS "AuditLog_resourceType_idx" ON "AuditLog"("resourceType");

-- Indexes on DocumentChunk
CREATE INDEX IF NOT EXISTS "DocumentChunk_documentId_idx" ON "DocumentChunk"("documentId");

-- Indexes on ClauseExtraction
CREATE INDEX IF NOT EXISTS "ClauseExtraction_documentId_idx" ON "ClauseExtraction"("documentId");

-- Indexes on User
CREATE INDEX IF NOT EXISTS "User_firmId_idx" ON "User"("firmId");
