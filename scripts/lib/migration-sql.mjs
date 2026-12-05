import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * SQL of one numbered migration for the offline checks. Migration 0011 ships a handful of generic sample
 * listings, but these checks (and the Workers tests, see vitest.config.ts) assert facts about the larger
 * set of 198 imported listings, which is kept as a test fixture in scripts/generated and is not part of any
 * migration, so they read that fixture in its place.
 */
export function migrationSql(root, name) {
  if (name.startsWith('0011_')) return readFileSync(join(root, 'scripts', 'generated', 'legacy-opportunities.sql'), 'utf8');
  return readFileSync(join(root, 'migrations', name), 'utf8');
}
