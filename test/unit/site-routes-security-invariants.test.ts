import { describe, expect, it } from 'vitest';
import {
  classifyRequest, DEFAULT_ROUTES, effectivePath, followRoutes, normalizePath, pageAddressProblem, resolveRouteMap,
  RESERVED_SEGMENTS, ROUTE_DEFS, routeHref, validateRouteRow,
} from '../../src/site-content/routes';

const moved = resolveRouteMap({ listings: '/yachts-for-sale', sell: '/sell-a-yacht', detail: '/yachts' });

describe('editable page addresses', () => {
  it('cleans an address and rejects unusable ones', () => {
    expect(normalizePath(' /Sell-A-Yacht/ ')).toBe('/sell-a-yacht');
    for (const bad of ['', '/', '/a b', '/-a', '/a--b/', '/a/b/c/d/e', '/ü', 'x'.repeat(101), 5, null]) expect(normalizePath(bad), String(bad)).toBeNull();
  });

  it('accepts the built-in addresses and an empty set', () => {
    expect(validateRouteRow({ ...DEFAULT_ROUTES })).toEqual([]);
    expect(validateRouteRow({})).toEqual([]);
    expect(resolveRouteMap(null)).toEqual(DEFAULT_ROUTES);
  });

  it('refuses platform addresses, duplicates and overlaps', () => {
    for (const reserved of RESERVED_SEGMENTS) expect(validateRouteRow({ sell: `/${reserved}/x` }).length, reserved).toBeGreaterThan(0);
    expect(validateRouteRow({ sell: '/contact' })).toHaveLength(1);
    expect(validateRouteRow({ sell: '/x', faq: '/x' })).toHaveLength(1);
    expect(validateRouteRow({ hotels: '/casinos-for-sale/hotels' })).toHaveLength(1);
    expect(validateRouteRow({ listings: '/a', detail: '/a/b' })).toHaveLength(1);
  });

  it('lets two pages swap addresses', () => {
    expect(validateRouteRow({ sell: '/contact', contact: '/get-in-touch' })).toEqual([]);
    const swapped = resolveRouteMap({ sell: '/contact', contact: '/get-in-touch' });
    expect(classifyRequest('/contact', swapped)).toEqual({ type: 'rewrite', to: '/sell-a-casino' });
    expect(classifyRequest('/get-in-touch', swapped)).toEqual({ type: 'rewrite', to: '/contact' });
    expect(classifyRequest('/sell-a-casino', swapped)).toEqual({ type: 'redirect', to: '/contact' });
  });

  it('serves a moved page from its built-in address and redirects the built-in address to the new one', () => {
    expect(classifyRequest('/yachts-for-sale', moved)).toEqual({ type: 'rewrite', to: '/casinos-for-sale' });
    expect(classifyRequest('/yachts-for-sale/spain/', moved)).toEqual({ type: 'rewrite', to: '/casinos-for-sale/spain' });
    expect(classifyRequest('/yachts/blue-one', moved)).toEqual({ type: 'rewrite', to: '/opportunities/blue-one' });
    expect(classifyRequest('/casinos-for-sale/spain', moved)).toEqual({ type: 'redirect', to: '/yachts-for-sale/spain' });
    expect(classifyRequest('/opportunities/blue-one', moved)).toEqual({ type: 'redirect', to: '/yachts/blue-one' });
    expect(classifyRequest('/sell-a-casino', moved)).toEqual({ type: 'redirect', to: '/sell-a-yacht' });
  });

  it('leaves every other address alone, and does nothing while nothing has moved', () => {
    for (const path of ['/', '/contact', '/dashboard/pages', '/api/x', '/legal/privacy', '/pages/x', '/unknown'])
      expect(classifyRequest(path, moved).type, path).toBe('none');
    for (const def of ROUTE_DEFS) expect(classifyRequest(def.defaultPath, DEFAULT_ROUTES).type, def.key).toBe('none');
  });

  it('falls back to the built-in addresses when stored data is invalid', () => {
    expect(resolveRouteMap({ sell: '/dashboard' })).toEqual(DEFAULT_ROUTES);
    expect(resolveRouteMap({ sell: '/x', faq: '/x' })).toEqual(DEFAULT_ROUTES);
  });

  it('builds links and follows moved pages in staff-written links', () => {
    expect(routeHref(moved, 'detail', '/blue-one')).toBe('/yachts/blue-one');
    expect(effectivePath(moved, '/casinos-for-sale')).toBe('/yachts-for-sale');
    expect(effectivePath(moved, '/legal/privacy')).toBe('/legal/privacy');
    expect(followRoutes('/casinos-for-sale?country=ES#top', moved)).toBe('/yachts-for-sale?country=ES#top');
    expect(followRoutes('/contact', moved)).toBe('/contact');
    expect(followRoutes('https://example.com/casinos-for-sale', moved)).toBe('https://example.com/casinos-for-sale');
    expect(followRoutes('//evil.example/casinos-for-sale', moved)).toBe('//evil.example/casinos-for-sale');
  });

  it('keeps a page of your own away from built-in and platform addresses', () => {
    expect(pageAddressProblem('/guides/buying', moved)).toBeNull();
    for (const taken of ['/yachts-for-sale', '/yachts-for-sale/x', '/casinos-for-sale', '/contact', '/yachts/blue-one', '/dashboard', '/api/x', '/legal/x'])
      expect(pageAddressProblem(taken, moved), taken).not.toBeNull();
  });
});
