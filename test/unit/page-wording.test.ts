import { describe, expect, it } from 'vitest';
import { COLLECTIONS } from '../../src/site-content/registry';
import { validateItem } from '../../src/site-content/validate';
import { optionsToText, parseOptions, wordingFor } from '../../src/site-content/wording';
import { BUYER_AREA_WORDING } from '../../src/site-content/wording-buyer';
import { CONTACT_WORDING } from '../../src/site-content/wording-contact';
import { DETAIL_WORDING } from '../../src/site-content/wording-detail';
import { LISTINGS_TYPE_OPTIONS, LISTINGS_WORDING } from '../../src/site-content/wording-lists';
import { PORTAL_WORDING } from '../../src/site-content/wording-portal';
import { SELL_OPTIONS, SELL_WORDING } from '../../src/site-content/wording-sell';

const PAGES = [
  ['listings_page', LISTINGS_WORDING],
  ['detail_page', DETAIL_WORDING],
  ['sell_page', SELL_WORDING],
  ['contact_page', CONTACT_WORDING],
  ['portal_pages', PORTAL_WORDING],
  ['buyer_area', BUYER_AREA_WORDING],
] as const;

describe('editable page wording', () => {
  it('has one dashboard collection per page, with every field defaulting to the built-in wording', () => {
    for (const [key, defs] of PAGES) {
      const collection = COLLECTIONS.find((c) => c.key === key);
      expect(collection, key).toBeDefined();
      expect(collection?.group).toBe('Pages');
      expect(collection?.fields.map((f) => f.name)).toEqual(defs.map((d) => d[0]));
      expect(new Set(defs.map((d) => d[0])).size, `${key} keys are unique`).toBe(defs.length);
      const row = collection!.defaults[0]!;
      for (const [name, , text] of defs) expect(row[name], `${key}.${name}`).toBe(text);
      const checked = validateItem(collection!, row);
      expect(checked.ok, `${key}: ${checked.ok ? '' : checked.errors.join('; ')}`).toBe(true);
    }
  });

  it('uses edited wording, falls back to the built-in wording when a field is empty, and fills placeholders', () => {
    const w = wordingFor<string>(LISTINGS_WORDING, { heroHeading: 'Explore yachts', heroIntro: '   ', countryHeading: 'Yachts in {country}' });
    expect(w('heroHeading')).toBe('Explore yachts');
    expect(w('heroIntro')).toContain('Browse currently published opportunities');
    expect(w('countryHeading', { country: 'Spain' })).toBe('Yachts in Spain');
    expect(w('countryMetaTitle', { country: 'Spain' })).toBe('Casino Opportunities in Spain');
    expect(w('doesNotExist')).toBe('');
  });

  it('reads choice lists in the staff order and ignores values the server does not accept', () => {
    const timing = SELL_OPTIONS.timingOptions;
    expect(parseOptions(optionsToText(timing), timing)).toEqual(timing.map(([v, l]) => [v, l]));
    expect(parseOptions('EXPLORING | Later\nASAP | Now\nBOGUS | Nope\nASAP | Again\nOVER_12_MONTHS', timing)).toEqual([
      ['EXPLORING', 'Later'],
      ['ASAP', 'Now'],
    ]);
    expect(parseOptions('', timing)).toHaveLength(timing.length);
    expect(parseOptions('BOGUS | Nope', timing)).toHaveLength(timing.length);
  });

  it('lets staff add their own types to the list filter, with clean stored values', () => {
    const text = `${optionsToText(LISTINGS_TYPE_OPTIONS)}\nsuper-yacht | Super yacht\nBad Value | Nope\nx | `;
    const parsed = parseOptions(text, LISTINGS_TYPE_OPTIONS, true);
    expect(parsed.at(-1)).toEqual(['super-yacht', 'Super yacht']);
    expect(parsed).toHaveLength(LISTINGS_TYPE_OPTIONS.length + 1);
  });
});
