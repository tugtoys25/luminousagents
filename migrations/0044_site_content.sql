-- Staff-managed site content (hero, home layout, lists, navigation, theme, footer, SEO).
-- A collection with no row in site_content_collections shows its built-in content (code defaults).
-- Once a collection is "customised" its rows are the whole truth, so staff can also delete every item.
CREATE TABLE IF NOT EXISTS site_content_collections (
  collection TEXT PRIMARY KEY,
  updated_by TEXT REFERENCES users(id),
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS site_content_items (
  id TEXT PRIMARY KEY,
  collection TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  data_json TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  updated_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_site_content_items_collection ON site_content_items(collection, sort_order);

-- (Cleanup of the values seeded by migration 0018 used to run here; 0018 is now a no-op, so there is nothing to remove.)
