import { describe, expect, it } from 'vitest';
import { adsFront, adsInject } from '../../src/ads/integration';
import { callAds, hmacHex, ipKey } from '../../src/ads/protocol';
import type { Env } from '../../src/env';

const cfg = {
  base: 'https://ads.example',
  id: '11111111-2222-4333-8444-555555555555',
  secret: 's'.repeat(40),
};
const on = {
  ADS_BASE_URL: cfg.base,
  ADS_INTEGRATION_ID: cfg.id,
  ADS_SECRET: cfg.secret,
} as unknown as Env;
const off = {} as Env;
const ctx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
} as unknown as ExecutionContext;
const page = (extra = '') =>
  new Response(`<html><body><h1>x</h1>${extra}</body></html>`, {
    headers: { 'content-type': 'text/html' },
  });
const answer =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });
async function token(kid = cfg.id, exp = Date.now() + 60000) {
  const payload = btoa(JSON.stringify({ v: 1, kid, vid: 'visit-1', exp }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${payload}.${await hmacHex(cfg.secret, `adnet-token\n${payload}`)}`;
}

describe('partner ads (brokerage line)', () => {
  it('does nothing without all three settings', async () => {
    expect(await adsFront(new Request('https://site.example/~abcd1'), off, ctx)).toBeNull();
    const res = await adsInject(new Request('https://site.example/'), off, page());
    expect(await res.text()).not.toContain('/ads/sdk.js');
  });

  it('redirects an eligible click with a token, and a failed one to the clean page', async () => {
    const go = (path: string, reply: () => Promise<Response>) =>
      adsFront(new Request(`https://site.example${path}`), on, ctx, reply);
    const ok = await go(
      '/buy/~abcd1',
      answer({ eligible: true, token: 't.t', destination: '/buy' }),
    );
    expect(ok?.headers.get('Location')).toBe('https://site.example/buy?_lv=t.t');
    const down = await go('/buy/~abcd1', answer({}, 500));
    expect(down?.headers.get('Location')).toBe('https://site.example/buy');
    const hostile = await go(
      '/~abcd1',
      answer({ eligible: true, token: 't', destination: '//evil.example' }),
    );
    expect(hostile?.headers.get('Location')).toBe('https://site.example/?_lv=t');
  });

  it('forwards the address on the click call only, and not when the site turns it off', async () => {
    const seen: string[] = [];
    const spy = (body: unknown) => async (_url: unknown, init?: RequestInit) => {
      seen.push(String(init?.body ?? ''));
      return new Response(JSON.stringify(body));
    };
    const req = () =>
      new Request('https://site.example/~abcd1', { headers: { 'CF-Connecting-IP': '203.0.113.9' } });
    await adsFront(req(), on, ctx, spy({ eligible: false }));
    expect(JSON.parse(seen[0] ?? '{}').ip).toBe('203.0.113.9');
    await adsFront(req(), { ...on, ADS_FORWARD_IP: 'off' } as unknown as Env, ctx, spy({ eligible: false }));
    expect(JSON.parse(seen[1] ?? '{}').ip).toBeUndefined();
    expect(seen[1]).not.toContain('203.0.113.9');
  });

  it('accepts only same-site messages that carry a genuine token', async () => {
    const post = async (value: string, headers: Record<string, string>, t = 'load') => {
      const body = JSON.stringify({ token: value, events: [{ t }] });
      const request = new Request('https://site.example/ads/collect', {
        method: 'POST',
        body,
        headers,
      });
      return (await adsFront(request, on, ctx, answer({})))?.status;
    };
    const mine = { Origin: 'https://site.example' };
    expect(await post(await token(), mine)).toBe(204);
    expect(await post(await token(), { 'Sec-Fetch-Site': 'same-origin' })).toBe(204);
    expect(await post(await token(), {})).toBe(403);
    expect(await post(await token(), { Origin: 'https://evil.example' })).toBe(403);
    expect(await post(await token(), mine, 'steal')).toBe(400);
    expect(await post('forged', mine)).toBe(400);
    expect(await post(await token('another-key'), mine)).toBe(400);
    expect(await post(await token(cfg.id, Date.now() - 3 * 3600000), mine)).toBe(400);
  });

  it('retries a failure with the same signature; a replay on retry means delivered', async () => {
    const run = async (statuses: [number, unknown][]) => {
      const nonces: string[] = [];
      const reply = async (_: string, init: RequestInit) => {
        nonces.push((init.headers as Record<string, string>)['X-Ads-Nonce'] ?? '');
        const [status, body] = statuses[nonces.length - 1] ?? [500, {}];
        return new Response(JSON.stringify(body), { status });
      };
      const options = { attempts: 3, sleep: async () => undefined };
      const result = await callAds(cfg, '/v1/events', {}, reply, options);
      return { result, calls: nonces.length, same: new Set(nonces).size === 1 };
    };
    const again = await run([
      [503, {}],
      [200, { success: true }],
    ]);
    expect(again.calls).toBe(2);
    expect(again.same).toBe(true);
    const replay = await run([
      [500, {}],
      [401, { error: 'replayed_request' }],
    ]);
    expect(replay.result?.replayed).toBe(true);
    const bad = await run([[401, { error: 'bad_signature' }]]);
    expect(bad.calls).toBe(1);
    expect(bad.result).toBeNull();
  });

  it('groups IPv6 by network', () => {
    expect(ipKey('2001:0db8:0:1:aaaa::1')).toBe(ipKey('2001:db8:0:1::2'));
    expect(ipKey('203.0.113.7')).toBe('203.0.113.7');
  });

  it('adds the script to public pages only, and gates it behind the cookie banner', async () => {
    const html = async (path: string, extra = '') => {
      const res = await adsInject(new Request(`https://site.example${path}`), on, page(extra));
      return res.text();
    };
    expect(await html('/')).toContain('<script src="/ads/sdk.js" defer></script>');
    expect(
      await html('/', '<script src="/static/js/analytics-consent-ui.js" defer></script>'),
    ).toContain('data-consent="required"');
    for (const path of ['/dashboard', '/account', '/api/x'])
      expect(await html(path)).not.toContain('/ads/sdk.js');
  });
});
