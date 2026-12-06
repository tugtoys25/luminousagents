import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUYER_AREA_WORDING } from '../../src/site-content/wording-buyer';
import { CONTACT_WORDING } from '../../src/site-content/wording-contact';
import { DETAIL_WORDING } from '../../src/site-content/wording-detail';
import { LISTINGS_WORDING } from '../../src/site-content/wording-lists';
import { PORTAL_WORDING } from '../../src/site-content/wording-portal';
import { SELL_WORDING } from '../../src/site-content/wording-sell';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const flat = (text: string) => text.replace(/\s+/g, ' ');

// The wording of these pages lives in the dashboard (Settings > Site content > Pages). A page file must not
// carry its own copy of that wording, or an edit in the dashboard would silently stop applying.
// The last value says whether the file must also be free of the text itself. The portal pages file also holds the
// staff sign-in pages, which are internal and keep their own wording, some of it identical to the buyer wording.
const PAGES: Array<[string, readonly (readonly [string, string, string, ('text' | 'textarea')?])[], boolean]> = [
  ['src/web/pages/public-listings.tsx', LISTINGS_WORDING, true],
  ['src/web/pages/public-detail.tsx', DETAIL_WORDING, true],
  ['src/web/pages/public-sell.tsx', SELL_WORDING, true],
  ['src/web/pages/public-info.tsx', CONTACT_WORDING, true],
  ['src/auth/portal-pages.ts', PORTAL_WORDING, false],
  ['src/buyers/profile-routes.ts', BUYER_AREA_WORDING, true],
];

describe('page wording is not hardcoded in the pages', () => {
  for (const [file, defs, checkText] of PAGES) {
    it(`${file} reads every piece of its wording through w('...')`, () => {
      const source = read(file);
      const code = flat(source);
      for (const [key, , text] of defs) {
        // A page reads a field as w('key') or, on the portal pages, as a %%W:key%% marker filled in when the page is sent.
        expect(source.includes(`'${key}'`) || new RegExp(`%%W[UEO]?:${key}%%`).test(source), `${file} never uses ${key}`).toBe(true);
        if (checkText && text.length >= 20 && !text.includes('\n') && !text.includes('{country}')) expect(code, `${file} still contains the text of ${key}`).not.toContain(text);
      }
    });
  }
});
