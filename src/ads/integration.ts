// Partner Ads integration for the brokerage line. The same signed protocol as the casino line (lummet-ads /v1/*).
// Off unless ADS_BASE_URL, ADS_INTEGRATION_ID and ADS_SECRET are all set (the control plane sets them on managed sites).
// The secret never reaches a browser. If lummet-ads is slow or down the visitor still reaches the page and the visit earns nothing.
import type { Env } from '../env';
import { ADS_SDK_JS } from './sdk';

const encoder = new TextEncoder();
const MARK = /^(.*)\/~([0-9A-Za-z]{4,16})\/?$/;
/** Signed-in and machine areas never carry the tracking script. */
const PRIVATE_PATH = /^\/(?:api|dashboard|account)(?:\/|$)/;
const CALL_TIMEOUT_MS = 2500;
let lastBeat = 0;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;
export interface AdsConfig {
  id: string;
  secret: string;
  base: string;
}

export function adsConfig(env: Env): AdsConfig | null {
  const id = String(env.ADS_INTEGRATION_ID ?? '');
  const secret = String(env.ADS_SECRET ?? '');
  const base = String(env.ADS_BASE_URL ?? '').replace(/\/+$/, '');
  const valid =
    /^[0-9a-f-]{36}$/.test(id) &&
    secret.length >= 32 &&
    /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(base);
  return valid ? { id, secret, base } : null;
}

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

/** Signed POST: `POST\nPATH\nTIMESTAMP_MS\nNONCE\nSHA256_HEX(BODY)`, HMAC-SHA256 with the key's secret. */
export async function callAds(
  cfg: AdsConfig,
  path: string,
  payload: unknown,
  fetchImpl: Fetch = (i, n) => fetch(i, n),
) {
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const bodyHash = hex(await crypto.subtle.digest('SHA-256', encoder.encode(body)));
  const signature = await hmacHex(cfg.secret, `POST\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
  try {
    const response = await fetchImpl(cfg.base + path, {
      method: 'POST',
      body,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'X-Ads-Integration': cfg.id,
        'X-Ads-Timestamp': timestamp,
        'X-Ads-Nonce': nonce,
        'X-Ads-Signature': signature,
      },
    });
    return response.ok ? ((await response.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
const dailyIpHash = async (cfg: AdsConfig, request: Request) => {
  const ip = request.headers.get('CF-Connecting-IP');
  return ip ? hmacHex(cfg.secret, `${ip}|${new Date().toISOString().slice(0, 10)}`) : '';
};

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
  if (Date.now() - lastBeat > 3600000) {
    lastBeat = Date.now();
    ctx.waitUntil(
      callAds(
        cfg,
        '/v1/heartbeat',
        {
          template_version: String(
            env.DEPLOYMENT_ID ? `bk-deploy-${env.DEPLOYMENT_ID}` : 'bk',
          ).slice(0, 40),
        },
        fetchImpl,
      ),
    );
  }
  if (url.pathname === '/ads/sdk.js' && request.method === 'GET')
    return new Response(ADS_SDK_JS, {
      headers: {
        'content-type': 'application/javascript; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    });

  if (url.pathname === '/ads/collect') {
    if (request.method !== 'POST')
      return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const origin = request.headers.get('Origin');
    if (origin && origin !== 'null' && hostOf(origin) !== url.host)
      return new Response(null, { status: 403 });
    let body: { token?: unknown; event?: unknown; events?: unknown } | null = null;
    try {
      const text = await request.text();
      body = text.length <= 2048 ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    const events = cleanEvents(body);
    if (!events || typeof body?.token !== 'string' || body.token.length > 400)
      return new Response(null, { status: 400 });
    ctx.waitUntil(
      callAds(
        cfg,
        '/v1/events',
        { token: body.token, events, ip_hash: await dailyIpHash(cfg, request) },
        fetchImpl,
      ),
    );
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  }

  const match =
    request.method === 'GET' || request.method === 'HEAD' ? MARK.exec(url.pathname) : null;
  if (!match) return null;
  const cf = (request.cf ?? {}) as {
    country?: string;
    continent?: string;
    asn?: number;
    botManagement?: { score?: number; verifiedBot?: boolean };
  };
  const purpose = ['Sec-Purpose', 'Purpose', 'X-Purpose']
    .map((name) => request.headers.get(name) ?? '')
    .join(' ');
  const answer = await callAds(
    cfg,
    '/v1/clicks',
    {
      code: match[2],
      country: cf.country || request.headers.get('CF-IPCountry') || '',
      continent: cf.continent ?? '',
      ip_hash: await dailyIpHash(cfg, request),
      ua: (request.headers.get('User-Agent') ?? '').slice(0, 300),
      referrer: (request.headers.get('Referer') ?? '').slice(0, 300),
      asn: cf.asn ?? null,
      bot_score: cf.botManagement?.score ?? null,
      verified_bot: cf.botManagement?.verifiedBot === true,
      prefetch: /prefetch|prerender/i.test(purpose) || request.headers.get('X-Moz') === 'prefetch',
    },
    fetchImpl,
  );
  if (answer?.eligible === true && typeof answer.token === 'string')
    return redirect(
      `${url.origin}${safePath(String(answer.destination ?? '/'))}?_lv=${encodeURIComponent(answer.token)}`,
    );
  return redirect(`${url.origin}${safePath(match[1] || '/')}`);
}

/** Adds the script tag to public HTML pages. */
export async function adsInject(request: Request, env: Env, response: Response): Promise<Response> {
  if (!adsConfig(env) || request.method !== 'GET' || response.status !== 200) return response;
  if (
    !/text\/html/i.test(response.headers.get('content-type') ?? '') ||
    PRIVATE_PATH.test(new URL(request.url).pathname)
  )
    return response;
  const text = await response.text();
  const end = text.lastIndexOf('</body>');
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  const body =
    end === -1
      ? text
      : `${text.slice(0, end)}<script src="/ads/sdk.js" defer></script>${text.slice(end)}`;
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
