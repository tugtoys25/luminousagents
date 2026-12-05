import type { Env } from '../env';
import { classifyRequest, DEFAULT_ROUTES, resolveRouteMap, type RouteMap } from '../site-content/routes';
import { loadRouteRow } from '../site-content/site-content-repo';

/** Short per-isolate memory of the page addresses, so a public request costs one cached lookup, not a query. */
const TTL_MS = 5000;
let memo: { at: number; map: RouteMap } | null = null;

/** Forget the remembered addresses. Called after staff save, so the change shows at once on this instance. */
export const forgetRouteMap = (): void => {
  memo = null;
};

/** The page addresses in force. Any failure (for example the table is missing) keeps the built-in addresses. */
export async function currentRouteMap(env: Env): Promise<RouteMap> {
  const now = Date.now();
  if (memo && now - memo.at < TTL_MS) return memo.map;
  let map: RouteMap = { ...DEFAULT_ROUTES };
  try {
    map = resolveRouteMap(await loadRouteRow(env.DB));
  } catch {
    /* built-in addresses */
  }
  memo = { at: now, map };
  return map;
}

const SKIP = ['/dashboard', '/api/', '/static/', '/media/', '/account', '/healthz', '/robots.txt', '/sitemap.xml'];

/**
 * Applies the staff-chosen page addresses before routing. A request for a moved page's new address is served
 * from the built-in address; a request for the built-in address of a moved page is redirected (301) to the
 * new one. Only page requests (GET and HEAD) are looked at.
 */
export async function withRoutes(request: Request, env: Env, next: (request: Request) => Promise<Response>): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next(request);
  const url = new URL(request.url);
  if (SKIP.some((prefix) => url.pathname === prefix || url.pathname.startsWith(prefix))) return next(request);
  const decision = classifyRequest(url.pathname, await currentRouteMap(env));
  if (decision.type === 'redirect') return new Response(null, { status: 301, headers: { Location: `${decision.to}${url.search}` } });
  if (decision.type === 'rewrite') {
    url.pathname = decision.to;
    return next(new Request(url.toString(), request));
  }
  return next(request);
}
