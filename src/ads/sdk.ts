// Partner Ads browser script, served at /ads/sdk.js. Same script as the casino line: it does nothing unless the visit came from a
// tracking link, keeps the visit token in this tab only, and reports page load, visible time, scroll depth and an interaction
// count to this site. No cookies, no typed text, no recordings.
// With the cookie banner on the page the Worker marks the tag data-consent="required": nothing is sent until the visitor accepts.
export const ADS_SDK_JS: string = `(function () {
  try {
    var KEY = '_adv', u = new URL(location.href), t = u.searchParams.get('_lv'), landing = false;
    var me = document.currentScript || document.querySelector('script[src*="/ads/sdk.js"]');
    var gated = !!(me && me.getAttribute('data-consent') === 'required'), stopped = false, started = false;
    if (t) {
      if (t.length > 400) return;
      u.searchParams.delete('_lv');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
      try { sessionStorage.setItem(KEY, t); } catch (e) {}
      landing = true;
    } else {
      try { t = sessionStorage.getItem(KEY); } catch (e) {}
      if (!t) return;
    }
    function forget() { stopped = true; try { sessionStorage.removeItem(KEY); } catch (e) {} }
    var visible = 0, since = document.visibilityState === 'visible' ? Date.now() : 0, maxScroll = 0, acts = 0, done = false;
    function tick() { if (since) { var n = Date.now(); visible += n - since; since = n; } }
    function scrolled() {
      var d = document.documentElement, room = d.scrollHeight - innerHeight;
      var p = room <= 1 ? 100 : Math.round(100 * (window.pageYOffset || d.scrollTop || 0) / room);
      if (p > maxScroll) maxScroll = Math.min(100, p);
    }
    function send(events) {
      if (stopped) return;
      var body = JSON.stringify({ token: t, events: events });
      if (navigator.sendBeacon) navigator.sendBeacon('/ads/collect', new Blob([body], { type: 'application/json' }));
      else fetch('/ads/collect', { method: 'POST', body: body, keepalive: true, headers: { 'content-type': 'application/json' } });
    }
    function engage() { tick(); scrolled(); return { t: 'engage', visible_ms: visible, scroll_pct: maxScroll, interactions: acts }; }
    function bump() { if (acts < 200) acts++; }
    function begin() {
      if (started || stopped) return; started = true;
      since = document.visibilityState === 'visible' ? Date.now() : 0; // time before consent does not count
      ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) { addEventListener(e, bump, { passive: true }); });
      addEventListener('scroll', scrolled, { passive: true });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') { tick(); since = 0; if (!done) send([engage()]); } else since = Date.now();
      });
      addEventListener('pagehide', function () { if (!done) { done = true; send([engage()]); } });
      send([landing ? { t: 'load' } : { t: 'pv' }]);
      setTimeout(function () { send([engage()]); }, 15000);
    }
    function ready() { if (document.readyState === 'complete') begin(); else addEventListener('load', begin); }
    if (!gated) { ready(); return; }
    document.addEventListener('lummet:consent', function (e) { if (e && e.detail && e.detail.analytics) ready(); else forget(); });
    if (window.lummetConsent === 'granted') ready(); else if (window.lummetConsent === 'denied') forget();
  } catch (e) {}
})();
`;
