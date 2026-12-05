import { env } from 'cloudflare:test';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { loadAllStored, resetCollection, seedCollection } from '../../src/site-content/site-content-repo';
import { forgetRouteMap, withRoutes } from '../../src/web/route-rewrite';
import { resolveSiteContent } from '../../src/site-content/resolve';

const ts = '2026-12-04T10:00:00.000Z';
const seen: string[] = [];
const next = async (request: Request) => {
  seen.push(new URL(request.url).pathname + new URL(request.url).search);
  return new Response('served', { status: 200 });
};
const move = async (data: Record<string, string>) => {
  await seedCollection(env.DB, 'routes', [{ id: 'r1', sortOrder: 0, enabled: true, data }], 'staff-test', ts);
  forgetRouteMap();
};

beforeAll(async () => {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO users (id, email, display_name, role, user_type, status, created_at, updated_at) VALUES ('staff-test', 'routes@example.com', 'Routes', 'admin', 'staff', 'active', ?, ?)",
  ).bind(ts, ts).run();
});

afterEach(async () => {
  seen.length = 0;
  await resetCollection(env.DB, 'routes');
  forgetRouteMap();
});

describe('page addresses at request time', () => {
  it('does nothing while no address has been changed', async () => {
    const res = await withRoutes(new Request('https://x.test/casinos-for-sale?q=1'), env, next);
    expect(res.status).toBe(200);
    expect(seen).toEqual(['/casinos-for-sale?q=1']);
  });

  it('serves a moved page from its built-in address, keeping the query', async () => {
    await move({ listings: '/yachts-for-sale', sell: '/sell-a-yacht' });
    await withRoutes(new Request('https://x.test/yachts-for-sale/spain?page=2'), env, next);
    await withRoutes(new Request('https://x.test/sell-a-yacht'), env, next);
    expect(seen).toEqual(['/casinos-for-sale/spain?page=2', '/sell-a-casino']);
  });

  it('redirects the built-in address of a moved page to the new one', async () => {
    await move({ listings: '/yachts-for-sale' });
    const res = await withRoutes(new Request('https://x.test/casinos-for-sale/spain?page=2'), env, next);
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('/yachts-for-sale/spain?page=2');
    expect(seen).toEqual([]);
  });

  it('only looks at page requests', async () => {
    await move({ listings: '/yachts-for-sale' });
    await withRoutes(new Request('https://x.test/casinos-for-sale', { method: 'POST' }), env, next);
    await withRoutes(new Request('https://x.test/api/casinos-for-sale'), env, next);
    expect(seen).toEqual(['/casinos-for-sale', '/api/casinos-for-sale']);
  });

  it('shows the new addresses to every page that builds a link', async () => {
    await move({ listings: '/yachts-for-sale', contact: '/get-in-touch' });
    const content = resolveSiteContent(await loadAllStored(env.DB));
    expect(content.routes.listings).toBe('/yachts-for-sale');
    expect(content.navHeader.find((item) => item.label === 'Opportunities')?.url).toBe('/yachts-for-sale');
    expect(content.navHeader.find((item) => item.style === 'cta')?.url).toBe('/get-in-touch');
    expect(content.notFound['secondaryUrl']).toBe('/yachts-for-sale');
  });
});
