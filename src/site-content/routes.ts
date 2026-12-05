/**
 * Editable public page addresses. Pure functions only (no I/O), so every rule is easy to test.
 *
 * The code keeps serving each built-in page at its original address. A person can give a page a new address in
 * the dashboard (Settings > Site content > Page addresses); the request is then rewritten to the original
 * address before routing, and the original address redirects to the new one, so no link breaks.
 */
import type { Row } from './types';

export type RouteKey = 'listings' | 'hotels' | 'archive' | 'detail' | 'sell' | 'contact' | 'services' | 'about' | 'faq';

export interface RouteDef {
  key: RouteKey;
  label: string;
  defaultPath: string;
  /** Pages below this address (a country, an opportunity) move together with it. */
  nested: boolean;
  help: string;
}

export const ROUTE_DEFS: readonly RouteDef[] = [
  { key: 'listings', label: 'Main list of opportunities', defaultPath: '/casinos-for-sale', nested: true,
    help: 'The list people browse. The pages for each country below it move with it.' },
  { key: 'hotels', label: 'Second list (a type or category)', defaultPath: '/casino-hotels', nested: false,
    help: 'A list filtered to one type of opportunity.' },
  { key: 'archive', label: 'Archive of past opportunities', defaultPath: '/archive', nested: false,
    help: 'Sold and withdrawn opportunities.' },
  { key: 'detail', label: 'Opportunity pages (address prefix)', defaultPath: '/opportunities', nested: true,
    help: 'Each opportunity is shown below this prefix, for example /prefix/name-of-opportunity.' },
  { key: 'sell', label: 'Sell with us page', defaultPath: '/sell-a-casino', nested: false,
    help: 'The page where owners submit an opportunity.' },
  { key: 'contact', label: 'Contact page', defaultPath: '/contact', nested: false, help: 'The enquiry form.' },
  { key: 'services', label: 'Services page', defaultPath: '/services', nested: false, help: '' },
  { key: 'about', label: 'About page', defaultPath: '/about', nested: false, help: '' },
  { key: 'faq', label: 'FAQ page', defaultPath: '/faq', nested: false, help: '' },
];

export type RouteMap = Record<RouteKey, string>;

export const DEFAULT_ROUTES: RouteMap = Object.fromEntries(ROUTE_DEFS.map((d) => [d.key, d.defaultPath])) as RouteMap;

/** First address segments owned by the platform itself. No page address may start with one of these. */
export const RESERVED_SEGMENTS: ReadonlySet<string> = new Set([
  'dashboard', 'api', 'admin', 'account', 'static', 'media', 'pages', 'forms', 'legal', 'register', 'login', 'logout',
  'forgot-password', 'reset-password', 'staff-access', 'buyer', 'buyers', 'seller', 'sellers', 'portal', 'mfa', 'en',
  'healthz', 'health', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'manifest.webmanifest', 'handshake',
]);

const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LENGTH = 100;
const MAX_DEPTH = 4;

/** "Sell-A-Yacht/" -> "/sell-a-yacht". Returns null when the address is not usable. Never returns "/". */
export function normalizePath(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const parts = input.trim().toLowerCase().split('/').filter((p) => p.length > 0);
  if (parts.length === 0 || parts.length > MAX_DEPTH) return null;
  if (!parts.every((p) => p.length <= 60 && SEGMENT.test(p))) return null;
  const path = `/${parts.join('/')}`;
  return path.length <= MAX_LENGTH ? path : null;
}

export const isReservedPath = (path: string): boolean => RESERVED_SEGMENTS.has(path.split('/')[1] ?? '');

const covers = (base: string, path: string, nested: boolean): boolean =>
  path === base || (nested && path.startsWith(`${base}/`));

/** Checks the whole set of addresses. Returns plain-language errors; an empty list means the set is valid. */
export function validateRouteRow(row: Row): string[] {
  const errors: string[] = [];
  const effective = new Map<RouteKey, string>();
  for (const def of ROUTE_DEFS) {
    const raw = row[def.key];
    if (raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
      effective.set(def.key, def.defaultPath);
      continue;
    }
    const path = normalizePath(raw);
    if (!path) {
      errors.push(`${def.label}: use lower-case letters, numbers and hyphens, with / between parts (for example /my-page). Up to ${MAX_DEPTH} parts.`);
      continue;
    }
    if (isReservedPath(path)) errors.push(`${def.label}: ${path} is used by the platform. Choose another address.`);
    effective.set(def.key, path);
  }
  const defs = ROUTE_DEFS.filter((d) => effective.has(d.key));
  for (const a of defs) {
    for (const b of defs) {
      if (a.key >= b.key) continue;
      const pa = effective.get(a.key)!;
      const pb = effective.get(b.key)!;
      if (covers(pa, pb, a.nested) || covers(pb, pa, b.nested))
        errors.push(`${a.label} and ${b.label} cannot share or overlap an address (${pa} and ${pb}).`);
    }
  }
  return errors;
}

/** The addresses to use. Falls back to the built-in address for anything missing or invalid, and to all of them if the set is invalid. */
export function resolveRouteMap(row: Row | null | undefined): RouteMap {
  if (!row || validateRouteRow(row).length > 0) return { ...DEFAULT_ROUTES };
  const map = { ...DEFAULT_ROUTES };
  for (const def of ROUTE_DEFS) map[def.key] = normalizePath(row[def.key]) ?? def.defaultPath;
  return map;
}

/** The address in force for a built-in page, given its built-in address (any other address is returned unchanged). */
export const effectivePath = (map: RouteMap, defaultPath: string): string => {
  const def = ROUTE_DEFS.find((d) => d.defaultPath === defaultPath);
  return def ? map[def.key] : defaultPath;
};

export const routeHref = (map: RouteMap, key: RouteKey, rest = ''): string => `${map[key]}${rest}`;

export type RouteDecision = { type: 'none' } | { type: 'rewrite'; to: string } | { type: 'redirect'; to: string };

const tail = (def: RouteDef, base: string, path: string): string => (def.nested ? path.slice(base.length) : '');

/**
 * What to do with a request path. "rewrite": serve it from the built-in address. "redirect": the built-in
 * address of a moved page, so send visitors to the new one. "none": nothing to do.
 */
export function classifyRequest(pathname: string, map: RouteMap): RouteDecision {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  for (const def of ROUTE_DEFS) {
    const own = map[def.key];
    if (!covers(own, path, def.nested)) continue;
    return own === def.defaultPath ? { type: 'none' } : { type: 'rewrite', to: `${def.defaultPath}${tail(def, own, path)}` };
  }
  for (const def of ROUTE_DEFS) {
    const own = map[def.key];
    if (own !== def.defaultPath && covers(def.defaultPath, path, def.nested))
      return { type: 'redirect', to: `${own}${tail(def, def.defaultPath, path)}` };
  }
  return { type: 'none' };
}

/** Points an internal link that targets a moved built-in page at its new address; any other link is returned as it was. */
export function followRoutes(url: string, map: RouteMap): string {
  if (!url.startsWith('/') || url.startsWith('//')) return url;
  const suffixAt = url.search(/[?#]/);
  const path = suffixAt === -1 ? url : url.slice(0, suffixAt);
  const rest = suffixAt === -1 ? '' : url.slice(suffixAt);
  const decision = classifyRequest(path, map);
  return decision.type === 'redirect' ? `${decision.to}${rest}` : url;
}

/** Why a managed page may not use this address, or null when it may. */
export function pageAddressProblem(path: string, map: RouteMap): string | null {
  if (isReservedPath(path)) return 'That address is used by the platform. Choose another one.';
  for (const def of ROUTE_DEFS) {
    if (covers(map[def.key], path, def.nested) || covers(def.defaultPath, path, def.nested))
      return `That address is already used by the ${def.label.toLowerCase()}.`;
  }
  return null;
}
