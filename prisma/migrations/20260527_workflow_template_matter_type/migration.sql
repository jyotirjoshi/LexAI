-- Add optional matter type targeting for workflow templates
ALTER TABLE "WorkflowTemplate"
ADD COLUMN IF NOT EXISTS "matterType" TEXT;