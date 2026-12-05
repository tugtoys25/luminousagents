-- A page can have its own web address (for example /guides/how-to-buy) instead of /pages/<slug>.
-- The column is optional and unique when set; existing pages keep working at /pages/<slug> unchanged.
ALTER TABLE managed_pages ADD COLUMN path TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_managed_pages_path ON managed_pages(path) WHERE path IS NOT NULL;
