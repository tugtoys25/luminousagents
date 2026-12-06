import { env } from 'cloudflare:test';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import portal from '../../src/auth/portal-pages';
import buyers from '../../src/buyers/profile-routes';
import { resetCollection, seedCollection } from '../../src/site-content/site-content-repo';

const ts = '2026-12-05T10:00:00.000Z';
const edit = (collection: string, data: Record<string, string>) =>
  seedCollection(env.DB, collection, [{ id: `${collection}-1`, sortOrder: 0, enabled: true, data }], 'portal-staff', ts);
const get = async (router: { request: (path: string, init?: RequestInit, env?: unknown) => Response | Promise<Response> }, path: string) =>
  (await router.request(path, undefined, env)).text();

beforeAll(async () => {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO users (id, email, display_name, role, user_type, status, created_at, updated_at) VALUES ('portal-staff', 'portal@example.com', 'Portal', 'admin', 'staff', 'active', ?, ?)",
  ).bind(ts, ts).run();
});

afterEach(async () => {
  await resetCollection(env.DB, 'portal_pages');
  await resetCollection(env.DB, 'buyer_area');
});

describe('registration and password pages', () => {
  it('show the built-in wording until someone edits it', async () => {
    const html = await get(portal, '/register');
    expect(html).toContain('Your next opportunity starts here.');
    expect(html).toContain('BUYER REGISTRATION');
    expect(html).toContain('<h1>Access to the right information, <em>at the right time.</em></h1>');
    expect(html).toContain('INTERNATIONAL BROKERAGE');
    expect(html).toContain('<option value="casino-hotel">Casino &amp; hotel</option>');
    expect(html).toContain('I have read the <a href="/legal/privacy">privacy notice</a> and agree');
    expect(html).not.toContain('%%');
    expect(await get(portal, '/forgot-password')).toContain('Send reset link');
    expect(await get(portal, '/reset-password')).toContain('At least 12 characters, with letters and numbers.');
  });

  it('use edited wording, escape it, and only accept known choices', async () => {
    await edit('portal_pages', {
      regHeading: 'Your next yacht starts here.',
      storyRegister: 'Find the *right* yacht',
      brandSubtitle: '<b>Yachts</b>',
      focusOptions: 'other | Anything\ncasino | Gaming\nbogus | Nope',
      regTitle: 'Yacht buyer registration',
    });
    const html = await get(portal, '/register');
    expect(html).toContain('Your next yacht starts here.');
    expect(html).toContain('<h1>Find the <em>right</em> yacht</h1>');
    expect(html).toContain('YACHT BUYER REGISTRATION');
    expect(html).toContain('&lt;b&gt;Yachts&lt;/b&gt;');
    expect(html).not.toContain('<b>Yachts</b>');
    expect(html).toContain('<option value="other">Anything</option><option value="casino">Gaming</option>');
    expect(html).not.toContain('bogus');
    expect(html).not.toContain('value="hotel"');
  });
});

describe('buyer sign-in and workspace', () => {
  it('show the built-in wording, and the edited wording once it is changed', async () => {
    const before = await get(buyers, '/account');
    expect(before).toContain('Your private<br><em>acquisition desk.</em>');
    expect(before).toContain('NDA &amp; access');
    expect(before).toContain('placeholder="United Kingdom, Spain, Europe"');
    expect(before).not.toContain('${');
    await edit('buyer_area', { gateHeading1: 'Your private', gateHeading2: 'yacht desk.', navNda: 'Agreements', gateIntro: 'Say <hi>' });
    const after = await get(buyers, '/account');
    expect(after).toContain('Your private<br><em>yacht desk.</em>');
    expect(after).toContain('>Agreements<');
    expect(after).toContain('Say &lt;hi&gt;');
  });
});
