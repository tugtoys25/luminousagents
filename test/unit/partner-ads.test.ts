import { describe, expect, it } from 'vitest';
import { adsFront, adsInject } from '../../src/ads/integration';
import type { Env } from '../../src/env';

const on = {
  ADS_BASE_URL: 'https://ads.example',
  ADS_INTEGRATION_ID: '11111111-2222-4333-8444-555555555555',
  ADS_SECRET: 's'.repeat(40),
} as unknown as Env;
const off = {} as Env;
const ctx = {
  waitUntil: () => undefined,
  passThroughOnException: () => undefined,
} as unknown as ExecutionContext;
const page = () =>
  new Response('<html><body><h1>x</h1></body></html>', {
    headers: { 'content-type': 'text/html' },
  });
const answer =
  (body: unknown, status = 200) =>
  async () =>
    new Response(JSON.stringify(body), { status });

describe('partner ads (brokerage line)', () => {
  it('does nothing without all three settings', async () => {
    expect(await adsFront(new Request('https://site.example/~abcd1'), off, ctx)).toBeNull();
    expect(
      await (await adsInject(new Request('https://site.example/'), off, page())).text(),
    ).not.toContain('/ads/sdk.js');
  });

  it('redirects an eligible click with a token, and a failed one to the clean page', async () => {
    const ok = await adsFront(
      new Request('https://site.example/buy/~abcd1'),
      on,
      ctx,
      answer({ eligible: true, token: 't.t', destination: '/buy' }),
    );
    expect(ok?.headers.get('Location')).toBe('https://site.example/buy?_lv=t.t');
    const down = await adsFront(
      new Request('https://site.example/buy/~abcd1'),
      on,
      ctx,
      answer({}, 500),
    );
    expect(down?.headers.get('Location')).toBe('https://site.example/buy');
    const hostile = await adsFront(
      new Request('https://site.example/~abcd1'),
      on,
      ctx,
      answer({ eligible: true, token: 't', destination: '//evil.example' }),
    );
    expect(hostile?.headers.get('Location')).toBe('https://site.example/?_lv=t');
  });

  it('accepts only same-site, well-formed collect messages', async () => {
    const post = (body: string, origin = 'https://site.example') =>
      adsFront(
        new Request('https://site.example/ads/collect', {
          method: 'POST',
          body,
          headers: { Origin: origin },
        }),
        on,
        ctx,
        answer({}),
      );
    expect((await post(JSON.stringify({ token: 't', events: [{ t: 'load' }] })))?.status).toBe(204);
    expect((await post(JSON.stringify({ token: 't', events: [{ t: 'steal' }] })))?.status).toBe(
      400,
    );
    expect((await post('{}', 'https://evil.example'))?.status).toBe(403);
  });

  it('adds the script to public pages only', async () => {
    expect(
      await (await adsInject(new Request('https://site.example/'), on, page())).text(),
    ).toContain('/ads/sdk.js');
    for (const path of ['/dashboard', '/account', '/api/x'])
      expect(
        await (await adsInject(new Request(`https://site.example${path}`), on, page())).text(),
      ).not.toContain('/ads/sdk.js');
  });
});
