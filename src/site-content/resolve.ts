import { COLLECTIONS, getCollection } from './registry';
import type { CollectionDef, NavItem, Row, SiteContent, StoredItem } from './types';
import { safeUrl } from './fields';
import { followRoutes, resolveRouteMap, type RouteMap } from './routes';

export interface Stored {
  customised: readonly string[];
  items: readonly StoredItem[];
}

export const DEFAULT_ID_PREFIX = 'default-';

/** One collection as the dashboard shows it: stored items when customised, otherwise the built-in ones (ids "default-N"). */
export function resolveForAdmin(def: CollectionDef, stored: Stored): { customised: boolean; items: Array<{ id: string; enabled: boolean; data: Row }> } {
  const customised = stored.customised.includes(def.key);
  if (!customised) return { customised, items: def.defaults.map((data, i) => ({ id: `${DEFAULT_ID_PREFIX}${i}`, enabled: true, data: { ...data } })) };
  const rows = stored.items.filter((i) => i.collection === def.key).sort((a, b) => a.sortOrder - b.sortOrder);
  const base = def.kind === 'singleton' ? (def.defaults[0] ?? {}) : {};
  const items = rows.map((r) => ({ id: r.id, enabled: r.enabled, data: { ...base, ...r.data } }));
  return { customised, items };
}

function singleton(def: CollectionDef, stored: Stored): Row {
  const first = resolveForAdmin(def, stored).items[0];
  return first ? first.data : { ...(def.defaults[0] ?? {}) };
}

function list(key: string, stored: Stored): Row[] {
  const def = getCollection(key);
  if (!def) return [];
  return resolveForAdmin(def, stored).items.filter((i) => i.enabled).map((i) => i.data);
}

/** Navigation links with unsafe or empty entries removed. */
export function cleanNav(rows: Row[]): NavItem[] {
  const out: NavItem[] = [];
  for (const row of rows) {
    const label = typeof row['label'] === 'string' ? row['label'].trim() : '';
    const url = safeUrl(row['url']);
    if (label && url) out.push({ ...row, label, url });
  }
  return out;
}

/** Points internal links in the given fields at the new address of any built-in page that has been moved. */
const followFields = (row: Row, fields: readonly string[], routes: RouteMap): Row => {
  const out: Row = { ...row };
  for (const field of fields) {
    const value = out[field];
    if (typeof value === 'string') out[field] = followRoutes(value, routes);
  }
  return out;
};
const followNav = (items: NavItem[], routes: RouteMap): NavItem[] => items.map((item) => ({ ...item, url: followRoutes(item.url, routes) }));

/** Builds everything the public pages read. Pure: no I/O, so it is trivially testable. */
export function resolveSiteContent(stored: Stored): SiteContent {
  const def = (key: string): CollectionDef => {
    const found = getCollection(key);
    if (!found) throw new Error(`Unknown content collection ${key}`);
    return found;
  };
  const routes = resolveRouteMap(singleton(def('routes'), stored));
  return {
    theme: singleton(def('theme'), stored),
    hero: followFields(singleton(def('hero'), stored), ['primaryUrl', 'secondaryUrl'], routes),
    copy: singleton(def('copy'), stored),
    footer: singleton(def('footer'), stored),
    seo: singleton(def('seo'), stored),
    notFound: followFields(singleton(def('not_found'), stored), ['primaryUrl', 'secondaryUrl'], routes),
    trust: list('trust', stored),
    stats: list('stats', stored),
    services: list('services', stored).map((row) => followFields(row, ['url'], routes)),
    offices: list('offices', stored),
    markets: list('markets', stored),
    faqs: list('faqs', stored),
    navHeader: followNav(cleanNav(list('nav_header', stored)), routes),
    navFooterExplore: followNav(cleanNav(list('nav_footer_explore', stored)), routes),
    navFooterInfo: followNav(cleanNav(list('nav_footer_info', stored)), routes),
    homeSections: list('home_sections', stored),
    routes,
    listingsPage: singleton(def('listings_page'), stored),
    detailPage: singleton(def('detail_page'), stored),
    sellPage: singleton(def('sell_page'), stored),
    contactPage: singleton(def('contact_page'), stored),
    portalPages: singleton(def('portal_pages'), stored),
    buyerArea: singleton(def('buyer_area'), stored),
    customised: COLLECTIONS.filter((c) => stored.customised.includes(c.key)).map((c) => c.key),
  };
}

/** Built-in content, used when the database is unavailable or nothing has been customised. */
export const defaultSiteContent = (): SiteContent => resolveSiteContent({ customised: [], items: [] });
