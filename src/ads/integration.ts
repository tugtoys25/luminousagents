// Partner Ads integration for the brokerage line. The same signed protocol as the casino line (lummet-ads /v1/*).
// Off unless ADS_BASE_URL, ADS_INTEGRATION_ID and ADS_SECRET are all set (the control plane sets them on managed sites).
// The secret never reaches a browser. If lummet-ads is slow or down the visitor still reaches the page and the visit earns nothing.
import type { Env } from '../env';
import { ADS_SDK_JS } from './sdk';
import {
  allow,
  callAds,
  EVENT_RETRY,
  networkHashes,
  takeFailures,
  tokenVisit,
  type AdsConfig,
  type Fetch,
} from './protocol';

const MARK = /^(.*)\/~([0-9A-Za-z]{4,16})\/?$/;
/** Signed-in and machine areas never carry the tracking script. */
const PRIVATE_PATH = /^\/(?:api|dashboard|account)(?:\/|$)/;
/** The site's cookie banner. When a page loads it, the tracking script waits for the visitor's choice. */
const CONSENT_SCRIPT = '/static/js/analytics-consent-ui.js';
const MINUTE = 60 * 1000;
let lastBeat = 0;

export function adsConfig(env: Env): AdsConfig | null {
  const id = String(env.ADS_INTEGRATION_ID ?? '');
  const secret = String(env.ADS_SECRET ?? '');
  const base = String(env.ADS_BASE_URL ?? '').replace(/\/+$/, '');
  const valid =
    /^[0-9a-f-]{36}$/.test(id) &&
    secret.length >= 32 &&
    /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(base);
  const forwardIp = String((env as { ADS_FORWARD_IP?: string }).ADS_FORWARD_IP ?? '').toLowerCase() !== 'off';
  return valid ? { id, secret, base, forwardIp } : null;
}

const whole = (value: unknown, max: number) =>
  Number.isFinite(Number(value)) ? Math.min(max, Math.max(0, Math.trunc(Number(value)))) : 0;
/** The browser message reduced to the fields the protocol accepts; a bad shape returns null. */
function cleanEvents(body: { event?: unknown; events?: unknown } | null) {
  const raw: unknown = Array.isArray(body?.events)
    ? body.events
    : body?.event !== undefined
      ? [{ t: body.event }]
      : null;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 8) return null;
  const out: Record<string, unknown>[] = [];
  for (const item of raw as (Record<string, unknown> | null)[]) {
    if (!item || typeof item !== 'object') return null;
    if (item.t === 'load' || item.t === 'pv') out.push({ t: item.t });
    else if (item.t === 'engage')
      out.push({
        t: 'engage',
        visible_ms: whole(item.visible_ms, 7200000),
        scroll_pct: whole(item.scroll_pct, 100),
        interactions: whole(item.interactions, 200),
      });
    else return null;
  }
  return out;
}

const hostOf = (value: string) => {
  try {
    return new URL(value).host;
  } catch {
    return '';
  }
};
const safePath = (path: string) =>
  path.startsWith('/') && !path.startsWith('//') && !/[\\\s]/.test(path) ? path : '/';
const redirect = (to: string) =>
  new Response(null, { status: 302, headers: { Location: to, 'cache-control': 'no-store' } });
const refuse = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers });

/** Browser events. Only this site's own pages, only genuine visit tokens, and not too many. */
async function collect(
  request: Request,
  cfg: AdsConfig,
  ctx: ExecutionContext,
  fetchImpl?: Fetch,
): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, { Allow: 'POST' });
  // A browser sends Origin (or Sec-Fetch-Site) on a POST; a request with neither is a script.
  const origin = request.headers.get('Origin');
  const sameSite =
    origin && origin !== 'null'
      ? hostOf(origin) === new URL(request.url).host
      : request.headers.get('Sec-Fetch-Site') === 'same-origin';
  if (!sameSite) return refuse(403);
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  const tooMany = () => refuse(429, { 'retry-after': '60' });
  if (!allow(`addr:${ip || 'none'}`, 120, MINUTE)) return tooMany();
  let body: { token?: unknown; event?: unknown; events?: unknown } | null = null;
  try {
    const text = await request.text();
    body = text.length <= 2048 ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  const events = cleanEvents(body);
  const token = body?.token;
  if (!events || typeof token !== 'string') return refuse(400);
  const visit = await tokenVisit(cfg, token);
  if (!visit) return refuse(400); // forged, another site, or too old: lummet-ads is never called
  if (!allow(`visit:${visit.visitId}`, 40, 10 * MINUTE)) return tooMany();
  const payload = { token, events, ...(await networkHashes(cfg, ip)) };
  ctx.waitUntil(callAds(cfg, '/v1/events', payload, fetchImpl, EVENT_RETRY));
  return refuse(204, { 'cache-control': 'no-store' });
}

/** A tracking link: register the click, then send the visitor to the clean page. Clicks are not retried. */
async function click(
  request: Request,
  cfg: AdsConfig,
  url: URL,
  prefix: string,
  code: string,
  fetchImpl?: Fetch,
): Promise<Response> {
  const cf = (request.cf ?? {}) as {
    country?: string;
    continent?: string;
    asn?: number;
    botManagement?: { score?: number; verifiedBot?: boolean };
  };
  const header = (name: string) => request.headers.get(name) ?? '';
  const purpose = ['Sec-Purpose', 'Purpose', 'X-Purpose'].map(header).join(' ');
  const payload = {
    code,
    country: cf.country || header('CF-IPCountry'),
    continent: cf.continent ?? '',
    ...(await networkHashes(cfg, header('CF-Connecting-IP'))),
    ...(cfg.forwardIp !== false && header('CF-Connecting-IP')
      ? { ip: header('CF-Connecting-IP').slice(0, 45) }
      : {}),
    ua: header('User-Agent').slice(0, 300),
    referrer: header('Referer').slice(0, 300),
    asn: cf.asn ?? null,
    bot_score: cf.botManagement?.score ?? null,
    verified_bot: cf.botManagement?.verifiedBot === true,
    prefetch: /prefetch|prerender/i.test(purpose) || header('X-Moz') === 'prefetch',
  };
  const answer = await callAds(cfg, '/v1/clicks', payload, fetchImpl);
  if (answer?.eligible === true && typeof answer.token === 'string') {
    const to = safePath(String(answer.destination ?? '/'));
    return redirect(`${url.origin}${to}?_lv=${encodeURIComponent(answer.token)}`);
  }
  return redirect(`${url.origin}${safePath(prefix || '/')}`);
}

/** Answers tracking links, /ads/sdk.js and /ads/collect. Returns null for every other request. */
export async function adsFront(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  fetchImpl?: Fetch,
): Promise<Response | null> {
  const cfg = adsConfig(env);
  if (!cfg) return null;
  const url = new URL(request.url);
  if (Date.now() - lastBeat > 60 * MINUTE) {
    lastBeat = Date.now();
    const version = env.DEPLOYMENT_ID ? `bk-deploy-${env.DEPLOYMENT_ID}` : 'bk';
    const beat = { template_version: version.slice(0, 40), ...takeFailures() };
    const retry = { attempts: 2, delaysMs: [1000] };
    ctx.waitUntil(callAds(cfg, '/v1/heartbeat', beat, fetchImpl, retry));
  }
  if (url.pathname === '/ads/sdk.js' && request.method === 'GET')
    return new Response(ADS_SDK_JS, {
      headers: {
        'content-type': 'application/javascript; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    });
  if (url.pathname === '/ads/collect') return collect(request, cfg, ctx, fetchImpl);
  const match =
    request.method === 'GET' || request.method === 'HEAD' ? MARK.exec(url.pathname) : null;
  if (!match) return null;
  return click(request, cfg, url, match[1] ?? '', match[2] ?? '', fetchImpl);
}

/** Adds the script tag to public HTML pages. */
export async function adsInject(request: Request, env: Env, response: Response): Promise<Response> {
  if (!adsConfig(env) || request.method !== 'GET' || response.status !== 200) return response;
  const isHtml = /text\/html/i.test(response.headers.get('content-type') ?? '');
  if (!isHtml || PRIVATE_PATH.test(new URL(request.url).pathname)) return response;
  const text = await response.text();
  const end = text.lastIndexOf('</body>');
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  const gate = text.includes(CONSENT_SCRIPT) ? ' data-consent="required"' : '';
  const tag = `<script src="/ads/sdk.js" defer${gate}></script>`;
  const body = end === -1 ? text : `${text.slice(0, end)}${tag}${text.slice(end)}`;
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

/**
 * The Worker's entry wrapper. Off unless the three settings exist: tracking links and /ads/* are answered first, then the
 * application, then the script tag is added to public pages.
 */
export async function withAds(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  next: () => Response | Promise<Response>,
): Promise<Response> {
  const answered = await adsFront(request, env, ctx);
  return answered ?? adsInject(request, env, await next());
}
