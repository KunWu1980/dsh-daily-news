import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFeed, mergeWorld, translateWorld, renderWorldSection, WORLD_FEEDS, wmProxyUrlOf, parseWmError } from '../lib/world.js';

test('world feed catalog has major agencies and Google News workarounds', () => {
  const ids = WORLD_FEEDS.map((f) => f.id);
  assert.ok(ids.includes('bbc'));
  assert.ok(ids.includes('reuters'));
  assert.ok(ids.includes('ap'));
  for (const f of ['aljazeera', 'scmp', 'nikkei', 'kyiv']) assert.ok(ids.includes(f), f + ' missing');
  assert.equal(WORLD_FEEDS.length, 25);
  assert.ok(WORLD_FEEDS.find((f) => f.id === 'reuters').url.includes('news.google.com'));
  for (const feed of WORLD_FEEDS) assert.match(feed.url, /^https:\/\//);
});

test('parseFeed handles RSS 2.0 with CDATA and pubDate', () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel>
    <title>Test</title>
    <item><title><![CDATA[ World leaders gather for <b>G20</b> summit ]]></title><link>https://example.com/a</link>
      <pubDate>Mon, 15 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[desc &amp; more]]></description></item>
    <item><title>Second story about the summit - Reuters</title><link>https://example.com/b</link></item>
  </channel></rss>`;
  const items = parseFeed(xml, { id: 't', name: 'Test Feed', lang: 'en' }, 5);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'World leaders gather for G20 summit');
  assert.equal(items[1].title, 'Second story about the summit');
  assert.equal(items[0].url, 'https://example.com/a');
  assert.equal(items[0].source, 'Test Feed');
  assert.ok(items[0].publishedMs > 0);
  assert.equal(items[0].description, 'desc & more');
});

test('parseFeed handles Atom format', () => {
  const xml = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
    <entry><title>Atom headline about the G20 summit</title><link href="https://example.com/atom"/><updated>2026-12-15T10:00:00Z</updated></entry>
  </feed>`;
  const items = parseFeed(xml, { id: 'a', name: 'Atom Feed', lang: 'en' }, 5);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, 'https://example.com/atom');
});

test('parseFeed drops live-blog and nav noise', () => {
  const xml = `<rss><channel>
    <item><title>LIVE: </title><link>https://example.com/live</link></item>
    <item><title>Skip to content</title><link>https://example.com/skip</link></item>
    <item><title>Real headline that carries actual news value</title><link>https://example.com/real</link></item>
  </channel></rss>`;
  const items = parseFeed(xml, { id: 'j', name: 'Junk Feed', lang: 'en' }, 5);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, 'https://example.com/real');
});

test('mergeWorld interleaves sources round-robin and caps the result', () => {
  const results = [
    { ok: true, name: 'A', items: [{ title: 'a1' }, { title: 'a2' }] },
    { ok: true, name: 'B', items: [{ title: 'b1' }, { title: 'b2' }] },
    { ok: false, name: 'C', items: [] },
  ];
  const merged = mergeWorld(results, 3);
  assert.deepEqual(merged.map((i) => i.title), ['a1', 'b1', 'a2']);
  assert.deepEqual(merged[0].sources, ['A']);
});

test('translateWorld uses ctx.translator and degrades gracefully on failure', async () => {
  const items = [
    { title: 'Hello world', lang: 'en', url: 'u1' },
    { title: 'Second headline', lang: 'en', url: 'u2' },
  ];
  const translator = {
    async availableProviders() { return ['google']; },
    resolve(request) {
      assert.equal(request.targetLanguage, 'zh');
      assert.equal(request.provider, 'google');
      return { provider: 'google', ...request };
    },
    async translate(spec) { return spec.text === 'Hello world' ? '你好世界' : '第二条标题'; },
  };
  const out = await translateWorld(items, translator, { concurrency: 2 });
  assert.equal(out[0].titleZh, '你好世界');
  assert.equal(out[0].translated, true);
  assert.equal(out[1].titleZh, '第二条标题');
  assert.equal(out[1].title, 'Second headline');

  const failing = {
    async availableProviders() { return ['bing']; },
    resolve(request) { return { provider: 'bing', ...request }; },
    async translate() { throw new Error('translation down'); },
  };
  const degraded = await translateWorld(items, failing, { concurrency: 2, allowFallback: false });
  assert.equal(degraded.length, 2);
  assert.ok(degraded.every((i) => i.translated === false));

  const noTranslator = await translateWorld(items, null, { allowFallback: false });
  assert.ok(noTranslator.every((i) => i.translated === false));
  assert.equal(degraded[0].translationVia, '');
});

test('translateWorld falls back to the keyless route and reuses the cache', async () => {
  const items = [
    { title: 'Western leaders denounce Putin', lang: 'en', url: 'u1' },
    { title: 'Second headline about the summit', lang: 'en', url: 'u2' },
  ];
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('First%20unknown') || String(url).includes('Western')) {
      return {
        ok: true,
        async json() {
          return { responseData: { translatedText: '西方领导人在G20上批评普京' } };
        },
      };
    }
    return {
      ok: true,
      async json() {
        return { responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS' } };
      },
    };
  };
  try {
    const known = {};
    const out = await translateWorld(items, null, { concurrency: 1, known });
    assert.equal(out[0].translated, true);
    assert.equal(out[0].translationVia, 'mymemory');
    assert.equal(out[0].titleZh, '西方领导人在G20上批评普京');
    assert.equal(out[1].translated, false, 'quota warning must not become a translation');
    assert.equal(Object.keys(known).length, 1);

    // Second pass: the cached headline is reused without another network call.
    const before = calls.length;
    const again = await translateWorld(items.slice(0, 1), null, { known });
    assert.equal(again[0].translationVia, 'cache');
    assert.equal(calls.length, before, 'a cached headline must not hit the network again');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('renderWorldSection lists translated headlines with their original and source', () => {
  const md = renderWorldSection({
    items: [
      { title: 'Serbia blast hits TNT supply', titleZh: '塞尔维亚爆炸冲击TNT供应', translated: true, url: 'https://example.com/a', source: 'France 24', publishedAt: '2026-12-15T09:30:00.000Z' },
      { title: 'Kennedy airport collision injures three', translated: false, url: '', source: 'CBS News', publishedAt: '' },
    ],
  });
  assert.match(md, /^## 国际媒体$/m);
  // The stamp is rendered in the reader's local time, so derive the expectation instead of hardcoding UTC.
  const stamp = new Date('2026-12-15T09:30:00.000Z');
  const p = (n) => String(n).padStart(2, '0');
  const local = `${stamp.getFullYear()}-${p(stamp.getMonth() + 1)}-${p(stamp.getDate())} ${p(stamp.getHours())}:${p(stamp.getMinutes())}`;
  assert.match(md, new RegExp(`1\\. \\[塞尔维亚爆炸冲击TNT供应\\]\\(https:\\/\\/example\\.com\\/a\\)（Serbia blast hits TNT supply） — France 24 · ${local}`));
  assert.match(md, /2\. Kennedy airport collision injures three — CBS News/);
  assert.equal(renderWorldSection({ items: [] }), '');
});

test('wmProxyUrlOf encodes a feed URL into the WM RSS proxy endpoint', () => {
  const feed = 'https://feeds.bbci.co.uk/news/world/rss.xml';
  assert.equal(wmProxyUrlOf(feed), 'https://api.worldmonitor.app/api/rss-proxy?url=' + encodeURIComponent(feed));
  assert.equal(wmProxyUrlOf(''), 'https://api.worldmonitor.app/api/rss-proxy?url=');
});

test('parseWmError extracts the JSON error message from a proxy refusal', () => {
  assert.equal(parseWmError('{"error":"Domain not allowed"}'), 'Domain not allowed');
  assert.equal(parseWmError('{"error":"Missing url parameter"}'), 'Missing url parameter');
  assert.equal(parseWmError('<rss><channel></channel></rss>'), '代理返回不可解析');
  assert.equal(parseWmError(''), '代理返回不可解析');
});
