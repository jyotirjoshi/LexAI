CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "Document"
ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (
  to_tsvector('english', coalesce(content, '') || ' ' || coalesce("originalName", ''))
) STORED;

CREATE INDEX IF NOT EXISTS "Document_search_vector_idx"
ON "Document"
USING GIN (search_vector);
