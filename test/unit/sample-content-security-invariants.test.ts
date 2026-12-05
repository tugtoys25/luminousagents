import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

// A new site must start with generic sample content: no real person, mailbox, phone number or company.
const REAL = /mayfair|brian|minister|btinternet|briancasinos|781 702|7817|221226|1424 22|\b1994\b/i;
const SHIPPED = [
  'migrations/0006_seed_reference_data.sql',
  'migrations/0010_sprint10_readiness.sql',
  'migrations/0011_seed_legacy_listings.sql',
  'migrations/0018_seed_contact_settings.sql',
  'migrations/0030_sprint30_nda_template_legal_gate.sql',
  'src/web/site-settings.ts',
  'src/web/content/site-content.ts',
  'src/web/static-pages.ts',
  'src/web/seo.ts',
  'src/site-content/registry-home.ts',
  'src/site-content/registry-lists.ts',
  'src/site-content/registry-site.ts',
];

describe('generic sample content', () => {
  it('ships no real person, contact detail or company name in seeds and built-in defaults', () => {
    for (const file of SHIPPED) expect(read(file), file).not.toMatch(REAL);
  });

  it('seeds exactly ten sample listings that stay private drafts and never overwrite an edit', () => {
    const sql = read('migrations/0011_seed_legacy_listings.sql');
    const inserts = sql.match(/INSERT OR IGNORE INTO opportunities/g) ?? [];
    expect(inserts).toHaveLength(10);
    expect(sql).not.toMatch(/INSERT INTO opportunities|ON CONFLICT|DELETE FROM|UPDATE opportunities/);
    expect(sql.match(/'draft', 'pending'/g)).toHaveLength(10);
    expect(sql.match(/Price on request', 'draft'/g)).toHaveLength(10);
    expect(sql.match(/, 0, '2026-12-04T00:00:00\.000Z', '2026-12-04T00:00:00\.000Z'\);/g)).toHaveLength(10);
    expect(sql.match(/Sample listing \d\d:/g)?.length).toBeGreaterThanOrEqual(10);
    expect(sql.length).toBeLessThan(20_000);
  });

  it('renames the brand values on sites created earlier without deleting anything', () => {
    const sql = read('migrations/0046_generic_sample_branding.sql');
    expect(sql).toContain("WHERE name = 'Mayfair NDA Acknowledgement'");
    expect(sql).toContain("value_json = '\"Casinos of Mayfair\"'");
    expect(sql).not.toMatch(/\bDELETE\b|\bDROP\b/i);
  });

  it('keeps the default profile photo generic', () => {
    expect(read('src/web/branding.ts')).toContain('/static/img/sample-profile.svg');
    expect(read('src/web/branding.ts')).not.toContain('brian-minister');
  });
});
