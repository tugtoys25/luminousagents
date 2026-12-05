import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTACT_WORDING } from '../../src/site-content/wording-contact';
import { DETAIL_WORDING } from '../../src/site-content/wording-detail';
import { LISTINGS_WORDING } from '../../src/site-content/wording-lists';
import { SELL_WORDING } from '../../src/site-content/wording-sell';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const flat = (text: string) => text.replace(/\s+/g, ' ');

// The wording of these pages lives in the dashboard (Settings > Site content > Pages). A page file must not
// carry its own copy of that wording, or an edit in the dashboard would silently stop applying.
const PAGES: Array<[string, readonly (readonly [string, string, string, ('text' | 'textarea')?])[]]> = [
  ['src/web/pages/public-listings.tsx', LISTINGS_WORDING],
  ['src/web/pages/public-detail.tsx', DETAIL_WORDING],
  ['src/web/pages/public-sell.tsx', SELL_WORDING],
  ['src/web/pages/public-info.tsx', CONTACT_WORDING],
];

describe('page wording is not hardcoded in the pages', () => {
  for (const [file, defs] of PAGES) {
    it(`${file} reads every piece of its wording through w('...')`, () => {
      const source = read(file);
      const code = flat(source);
      for (const [key, , text] of defs) {
        expect(source, `${file} never uses ${key}`).toContain(`'${key}'`);
        if (text.length >= 20 && !text.includes('\n') && !text.includes('{country}')) expect(code, `${file} still contains the text of ${key}`).not.toContain(text);
      }
    });
  }
});
