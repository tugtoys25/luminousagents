import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { customPageResponse } from '../../src/web/pages/custom-page';

const ts = '2026-12-04T10:00:00.000Z';
const insert = (id: string, slug: string, path: string | null, status: string) =>
  env.DB.prepare(
    'INSERT INTO managed_pages (id, slug, path, title, description, body_markdown, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
  ).bind(id, slug, path, `Title ${slug}`, 'About this guide', 'First paragraph.\n\nSecond paragraph.', status, ts, ts).run();
const get = (path: string, method = 'GET') => customPageResponse(env, new Request(`https://x.test${path}`, { method }));

describe('pages with their own web address', () => {
  it('serves a published page at its address, in the site layout', async () => {
    await insert('cp1', 'buying-guide', '/guides/buying', 'published');
    const res = await get('/guides/buying');
    expect(res?.status).toBe(200);
    const html = await res!.text();
    expect(html).toContain('Title buying-guide');
    expect(html).toContain('First paragraph.');
    expect(html).toContain('/guides/buying');
    expect((await get('/guides/buying/'))?.status).toBe(200);
    expect(await (await get('/guides/buying', 'HEAD'))!.text()).toBe('');
  });

  it('does not serve drafts, archived pages, unknown addresses or other methods', async () => {
    await insert('cp2', 'draft-guide', '/guides/draft', 'draft');
    await insert('cp3', 'old-guide', '/guides/old', 'archived');
    expect(await get('/guides/draft')).toBeNull();
    expect(await get('/guides/old')).toBeNull();
    expect(await get('/guides/missing')).toBeNull();
    expect(await get('/', 'GET')).toBeNull();
    expect(await get('/guides/buying', 'POST')).toBeNull();
  });

  it('ignores a page that only has a /pages/ address', async () => {
    await insert('cp4', 'plain-page', null, 'published');
    expect(await get('/plain-page')).toBeNull();
  });
});
