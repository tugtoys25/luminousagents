// The wire protocol with lummet-ads (same rules as the casino line): signed calls with retry, network hashes, visit tokens and
// a small in-memory rate limit. Nothing here touches the database, and the secret never leaves the Worker.
export interface AdsConfig {
  id: string;
  secret: string;
  base: string;
  /**
   * Send the visitor address on the click call, for ONE lookup by lummet-ads (VPN / proxy detection); it is never stored there.
   * Off when the site sets ADS_FORWARD_IP to "off".
   */
  forwardIp?: boolean;
}
export type Fetch = (input: string, init: RequestInit) => Promise<Response>;
export interface CallOptions {
  attempts?: number;
  delaysMs?: number[];
  sleep?: (ms: number) => Promise<unknown>;
}

const encoder = new TextEncoder();
const CALL_TIMEOUT_MS = 2500;
/** Browser events must not be lost: three attempts, 0.3 s and 1.2 s apart, after the visitor has been answered. */
export const EVENT_RETRY: CallOptions = { attempts: 3, delaysMs: [300, 1200] };

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

// Failed calls since the last heartbeat: each is logged, and staff see the count next to the site's key.
let failedCalls = 0;
let lastFailure: string | null = null;
function noteFailure(path: string, why: string | number) {
  failedCalls += 1;
  lastFailure = `${path}:${why}`;
  console.error(JSON.stringify({ event: 'ads_call_failed', path, why }));
}
export function takeFailures() {
  const out = { failed_calls: failedCalls, last_failure: lastFailure };
  failedCalls = 0;
  lastFailure = null;
  return out;
}

/**
 * Signed POST: `POST\nPATH\nTIMESTAMP_MS\nNONCE\nSHA256_HEX(BODY)`, HMAC-SHA256 with the key's secret.
 * With `attempts` > 1, a network error, timeout, 429 or 5xx is retried with the SAME signed request. lummet-ads gives the
 * nonce back when it failed on its side, so "replayed_request" on a retry means the first attempt had already arrived.
 */
export async function callAds(
  cfg: AdsConfig,
  path: string,
  payload: unknown,
  fetchImpl: Fetch = (i, n) => fetch(i, n),
  options: CallOptions = {},
): Promise<Record<string, unknown> | null> {
  const {
    attempts = 1,
    delaysMs = [],
    sleep = (ms: number) => new Promise((r) => setTimeout(r, ms)),
  } = options;
  const body = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const bodyHash = hex(await crypto.subtle.digest('SHA-256', encoder.encode(body)));
  const signature = await hmacHex(cfg.secret, `POST\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`);
  const headers = {
    'content-type': 'application/json',
    'X-Ads-Integration': cfg.id,
    'X-Ads-Timestamp': timestamp,
    'X-Ads-Nonce': nonce,
    'X-Ads-Signature': signature,
  };
  let why: string | number = 'network';
  for (let attempt = 0; attempt < Math.max(1, attempts); attempt++) {
    if (attempt > 0) await sleep(delaysMs[attempt - 1] ?? delaysMs[delaysMs.length - 1] ?? 500);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CALL_TIMEOUT_MS);
    try {
      const response = await fetchImpl(cfg.base + path, {
        method: 'POST',
        body,
        headers,
        signal: controller.signal,
      });
      if (response.ok) return (await response.json()) as Record<string, unknown>;
      if (response.status === 401 && attempt > 0) {
        const answer = (await response.json().catch(() => null)) as { error?: string } | null;
        if (answer?.error === 'replayed_request') return { success: true, replayed: true };
      }
      why = response.status;
      if (response.status < 500 && response.status !== 429) break; // permanent: do not retry
    } catch (e) {
      why = e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network';
    } finally {
      clearTimeout(timer);
    }
  }
  noteFailure(path, why);
  return null;
}

/** IPv6 is grouped by /64 (one household or phone rotates addresses inside it). Same rule as the control plane. */
export function ipKey(ip: string): string {
  const s =
    ip
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, '')
      .split('%')[0] ?? '';
  if (!s.includes(':')) return s;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
  if (mapped?.[1]) return mapped[1];
  const [head, tail = null] = s.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const zeros = Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0');
  const groups = tail === null ? a : [...a, ...zeros, ...b];
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, '') || '0')
    .join(':')}::/64`;
}
/** Daily-rotating hashes for today and yesterday, so a visit can be matched across one midnight. Never the raw address. */
export async function networkHashes(cfg: AdsConfig, ip: string, now = Date.now()) {
  if (!ip) return { ip_hash: '', ip_hash_prev: '' };
  const day = (at: number) => `${ipKey(ip)}|${new Date(at).toISOString().slice(0, 10)}`;
  return {
    ip_hash: await hmacHex(cfg.secret, day(now)),
    ip_hash_prev: await hmacHex(cfg.secret, day(now - 86400000)),
  };
}

const ENGAGEMENT_WINDOW_MS = 2 * 3600 * 1000;
/** Only a token made for THIS site's key, correctly signed and not too old, is worth a call to lummet-ads. */
export async function tokenVisit(cfg: AdsConfig, token: string, now = Date.now()) {
  if (token.length > 400 || !/^[A-Za-z0-9_-]+\.[0-9a-f]{64}$/.test(token)) return null;
  const [payload = '', signature = ''] = token.split('.');
  let data: { v?: number; kid?: string; vid?: unknown; exp?: unknown };
  try {
    const raw = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    data = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
  if (data?.v !== 1 || data.kid !== cfg.id || typeof data.vid !== 'string') return null;
  if (typeof data.exp !== 'number' || now > data.exp + ENGAGEMENT_WINDOW_MS) return null;
  const expected = await hmacHex(cfg.secret, `adnet-token\n${payload}`);
  let diff = expected.length ^ signature.length;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ (signature.charCodeAt(i) || 0);
  return diff === 0 ? { visitId: data.vid } : null;
}

// Per Worker instance; it only has to stop one visit or address from becoming a stream of calls to lummet-ads.
const buckets = new Map<string, { start: number; n: number; windowMs: number }>();
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (buckets.size > 5000)
    for (const [k, b] of buckets) if (now - b.start > b.windowMs) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.start > windowMs) {
    buckets.set(key, { start: now, n: 1, windowMs });
    return true;
  }
  return ++bucket.n <= limit;
}
