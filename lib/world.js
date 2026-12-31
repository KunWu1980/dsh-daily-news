/** World news agencies: public RSS feeds, dedupe, freshness filter and auto-translation
 *  via the host's ctx.translator (anonymous Google/Bing routes need no API key). */
import * as store from './state.js';
import {
  cooldownLeftMs, describeLimiter, hostOf, markRequest, noteFailure, noteSuccess,
  readLimiter, waitMs, writeLimiter,
} from './ratelimit.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/** Major public news-agency / publisher feeds. Reuters & AP official RSS shut down in 2020,
 *  so their feeds use Google News site: search URLs (the maintained workaround).
 *  `fallback` is the same trick for publishers whose own host is unreachable from some
 *  networks (BBC/Guardian/NYT… are blocked in mainland China): Google News stays reachable. */
const GN = (q) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
export const WORLD_FEEDS = [
  { id: 'bbc', name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', lang: 'en', fallback: GN('site:bbc.com world when:1d') },
  { id: 'guardian', name: 'Guardian World', url: 'https://www.theguardian.com/world/rss', lang: 'en', fallback: GN('site:theguardian.com world when:1d') },
  { id: 'npr', name: 'NPR News', url: 'https://feeds.npr.org/1001/rss.xml', lang: 'en' },
  { id: 'nprworld', name: 'NPR World', url: 'https://feeds.npr.org/1004/rss.xml', lang: 'en' },
  { id: 'france24', name: 'France 24', url: 'https://www.france24.com/en/rss', lang: 'en' },
  { id: 'dw', name: 'DW News', url: 'https://rss.dw.com/xml/rss-en-all', lang: 'en', fallback: GN('site:dw.com when:1d') },
  { id: 'euronews', name: 'Euronews', url: 'https://www.euronews.com/rss?format=xml', lang: 'en', fallback: GN('site:euronews.com when:1d') },
  { id: 'cbc', name: 'CBC World', url: 'https://www.cbc.ca/webfeed/rss/rss-world', lang: 'en', fallback: GN('site:cbc.ca world when:1d') },
  { id: 'abc', name: 'ABC News', url: 'https://feeds.abcnews.com/abcnews/topstories', lang: 'en' },
  { id: 'cbs', name: 'CBS News', url: 'https://www.cbsnews.com/latest/rss/main', lang: 'en' },
  { id: 'nbc', name: 'NBC News', url: 'https://feeds.nbcnews.com/nbcnews/public/news', lang: 'en', fallback: GN('site:nbcnews.com when:1d') },
  { id: 'nyt', name: 'NYT World', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', lang: 'en', fallback: GN('site:nytimes.com world when:1d') },
  { id: 'wapo', name: 'Washington Post', url: 'https://feeds.washingtonpost.com/rss/world', lang: 'en', fallback: GN('site:washingtonpost.com world when:1d') },
  { id: 'wsj', name: 'WSJ World', url: 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews', lang: 'en' },
  { id: 'lemonde', name: 'Le Monde', url: 'https://www.lemonde.fr/en/rss/une.xml', lang: 'en', fallback: GN('site:lemonde.fr/en when:1d') },
  { id: 'independent', name: 'The Independent', url: 'https://www.independent.co.uk/news/world/rss', lang: 'en', fallback: GN('site:independent.co.uk world when:1d') },
  { id: 'unnews', name: 'UN News', url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', lang: 'en' },
  { id: 'koreaherald', name: 'Korea Herald', url: 'https://www.koreaherald.com/rss/newsAll', lang: 'en' },
  { id: 'cnbc', name: 'CNBC World', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', lang: 'en' },
  { id: 'reuters', name: 'Reuters World', url: GN('site:reuters.com world when:1d'), lang: 'en' },
  { id: 'ap', name: 'AP World', url: GN('site:apnews.com "World News" when:1d'), lang: 'en' },
  { id: 'aljazeera', name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', lang: 'en', fallback: GN('site:aljazeera.com when:1d') },
  { id: 'scmp', name: 'SCMP', url: 'https://www.scmp.com/rss/1/news.xml', lang: 'en', fallback: GN('site:scmp.com when:1d') },
  { id: 'nikkei', name: 'Nikkei Asia', url: 'https://asia.nikkei.com/rss/news', lang: 'en', fallback: GN('site:asia.nikkei.com when:1d') },
  { id: 'kyiv', name: 'Kyiv Independent', url: GN('site:kyivindependent.com when:1d'), lang: 'en' },
];

function decodeEntities(value) {
  return String(value == null ? '' : value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gs, '$1')
    // Strip markup before decoding entities, so a title like "&lt;5%" keeps its text
    // and an encoded tag cannot smuggle markup into the title.
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function tagOf(block, name) {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i').exec(block);
  if (match) return decodeEntities(match[1]);
  // Atom links are <link href="..."/>. Feeds usually list rel="self" (the feed API) first,
  // so prefer rel="alternate" or a link without rel, and only then the first href.
  if (name === 'link') {
    const links = [...block.matchAll(/<link\b([^>]*)>/gi)].map((m) => m[1]);
    const hrefOf = (attrs) => {
      const m = /href\s*=\s*["']([^"']+)["']/i.exec(attrs);
      return m ? decodeEntities(m[1]) : '';
    };
    const relOf = (attrs) => {
      const m = /rel\s*=\s*["']([^"']*)["']/i.exec(attrs);
      return m ? m[1].toLowerCase() : '';
    };
    const preferred = links.find((attrs) => ['alternate', ''].includes(relOf(attrs)));
    const chosen = preferred || links[0];
    if (chosen) return hrefOf(chosen);
  }
  if (name === 'link') {
    // Some feeds only publish a permalink guid.
    const guid = /<guid\b([^>]*)>([\s\S]*?)<\/guid>/i.exec(block);
    if (guid && !/isPermaLink\s*=\s*["']false["']/i.test(guid[1])) {
      const value = decodeEntities(guid[2]);
      if (/^https?:\/\//i.test(value)) return value;
    }
  }
  return '';
}

function parseDate(value) {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

/** Feeds carry live blogs, video stubs and nav links; those are noise in a digest. */
function isJunkTitle(title) {
  const text = String(title || '').trim();
  if (text.length < 8) return true;
  if (/^(live|watch|listen|video|photos?|podcast|newsletter)\s*[:：\-–—]?\s*$/i.test(text)) return true;
  if (/^(live updates?|breaking news|latest news|home page|skip to content)$/i.test(text)) return true;
  return false;
}

/** WorldMonitor's public RSS proxy: a Vercel-edge egress with a 428-host allowlist.
 *  It covers the 14 of our 21 feeds whose host it accepts, and gives us a second
 *  network path when the publisher blocks us directly. Off by default; opt-in via
 *  `worldRssProxy: true`. The proxy caps the body at 20 items / 5 MiB and always
 *  answers as text/plain, so the same `parseFeed` handles both legs. */
const WM_RSS_PROXY = 'https://api.worldmonitor.app/api/rss-proxy?url=';

export function wmProxyUrlOf(feedUrl) {
  try {
    return WM_RSS_PROXY + encodeURIComponent(feedUrl);
  } catch {
    return '';
  }
}

export function parseWmError(xml) {
  const text = String(xml || '');
  const match = /"error"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(text);
  return match ? match[1] : '代理返回不可解析';
}

/** Google News appends " - Publisher" to every headline. */
function stripPublisher(title, sourceName) {
  const text = String(title || '').trim();
  const suffixes = [
    sourceName,
    'Reuters', 'AP News', 'Associated Press', 'BBC', 'BBC News', 'The Guardian',
    'The New York Times', 'The Washington Post', 'NBC News', 'CBC', 'DW', 'DW.COM',
    'euronews', 'Le Monde.fr', 'The Independent', 'WSJ', 'The Wall Street Journal',
  ].filter(Boolean);
  for (const suffix of suffixes) {
    const tail = ' - ' + suffix;
    if (text.toLowerCase().endsWith(tail.toLowerCase())) {
      const stripped = text.slice(0, text.length - tail.length).trim();
      if (stripped.length >= 18) return stripped;
    }
  }
  return text;
}

/** Parse RSS 2.0 and Atom feeds into a common shape. */
export function parseFeed(xml, feed, limit = 8) {
  const items = [];
  const re = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi;
  let match;
  while ((match = re.exec(xml)) && items.length < limit) {
    const block = match[1];
    const title = tagOf(block, 'title');
    const link = tagOf(block, 'link');
    const pubDate = tagOf(block, 'pubDate') || tagOf(block, 'published') || tagOf(block, 'updated');
    const description = tagOf(block, 'description') || tagOf(block, 'summary');
    if (!title || !link) continue;
    if (isJunkTitle(title)) continue;
    items.push({
      title: stripPublisher(title, feed.name),
      url: link,
      source: feed.name,
      feedId: feed.id,
      lang: feed.lang || 'en',
      publishedAt: pubDate,
      publishedMs: parseDate(pubDate),
      description: description ? description.slice(0, 200) : '',
    });
  }
  return items;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchFeed(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      const error = new Error(`HTTP ${res.status}`);
      error.status = res.status;
      const retryAfter = Number(res.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter >= 0) error.retryAfter = retryAfter;
      throw error;
    }
    return text;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('请求超时');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** A 200 response is not automatically a feed: anti-bot pages and error HTML arrive as HTML. */
function looksLikeFeed(xml) {
  const head = String(xml || '').slice(0, 4096);
  return /<rss[\s>]|<feed[\s>]|<channel[\s>]/i.test(head);
}

function saveFeedCache(dir, id, xml) {
  try {
    store.writeCache(dir, `world-${id}`, { fetchedAt: Date.now(), xml });
    return true;
  } catch {
    // A read-only or locked state dir must not turn into a "source unreachable" verdict.
    return false;
  }
}

function dedupeKeyOf(title) {
  const normalized = String(title || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .slice(0, 80);
  if (normalized) return normalized;
  // Non-Latin scripts that the coarse filter above removed still deserve a key.
  const raw = String(title || '').toLowerCase().trim();
  return raw ? `raw:${raw.slice(0, 60)}` : '';
}

/**
 * Fetch configured world feeds. Results are cached per feed in stateDir and reused on failure.
 * `maxAgeHours` filters out stale feeds (Xinhua's English RSS stopped updating years ago).
 */
export async function fetchWorldFeeds(
  cfg,
  { maxAgeHours = 96, perFeed = 6, timeoutMs = 9000, concurrency = 5 } = {},
) {
  const dir = cfg.stateDir;
  const now = Date.now();
  const cutoff = now - maxAgeHours * 3600 * 1000;
  // An empty selection means "all feeds"; otherwise only the chosen publishers are fetched.
  const wanted = Array.isArray(cfg.worldSources) && cfg.worldSources.length ? new Set(cfg.worldSources) : null;
  const feeds = wanted ? WORLD_FEEDS.filter((feed) => wanted.has(feed.id)) : WORLD_FEEDS;
  const results = new Array(feeds.length);
  const limiter = readLimiter(dir);
  const gapBase = cfg.worldRequestGapMs || 250;
  // Remember feeds that just failed so a filtered network does not burn a timeout on
  // every refresh; they are retried after the cooldown.
  const COOLDOWN_MS = 2 * 3600 * 1000;
  const healthBook = (() => {
    try {
      const book = store.readCache(dir, 'world-health');
      return book && typeof book === 'object' ? book : {};
    } catch {
      return {};
    }
  })();

  // One feed = at most two attempts (own host, then Google News) + cache fallback.
  const loadOne = async (feed) => {
    let xml = null;
    let fromCache = false;
    let error = null;
    let viaFallback = false;
    let viaProxy = false;
    const record = healthBook[feed.id];
    const cooling = record && record.failedAt && now - record.failedAt < COOLDOWN_MS;
    if (cooling) {
      // Skip the network entirely; cached articles (if any) still render.
      error = record.error || '近期不可达';
      const cached = store.readCache(dir, `world-${feed.id}`);
      if (cached && typeof cached.xml === 'string') {
        xml = cached.xml;
        fromCache = true;
      }
    } else {
      const attempt = async (url, options = {}) => {
        const host = hostOf(url);
        // The proxy host is a shared third-party egress: back it off 2s per request
        // so one run stays far under its Vercel quota, independent of the gap we
        // have learned for the publisher's own host.
        const effectiveGap = options.proxy ? Math.max(gapBase, 2000) : gapBase;
        const wait = Math.min(waitMs(limiter, host, effectiveGap), 4000);
        if (wait > 0) await sleep(wait);
        markRequest(limiter, host);
        try {
          const body = await fetchFeed(url, timeoutMs);
          // The WM proxy answers an error as a 200 JSON body (e.g. Domain not
          // allowed). Let the caller distinguish that from real XML.
          if (!options.proxy && !looksLikeFeed(body)) throw new Error('响应不是 RSS/Atom');
          noteSuccess(limiter, host, effectiveGap);
          return body;
        } catch (e) {
          noteFailure(limiter, host, {
            status: Number(e && e.status) || 0,
            retryAfterMs: e && e.retryAfter ? e.retryAfter * 1000 : 0,
            baseGapMs: effectiveGap,
          });
          throw e;
        }
      };
      // A host that just refused us stays parked; serve its cached feed instead of retrying.
      const parkLeft = Math.max(
        cooldownLeftMs(limiter, hostOf(feed.url)),
        feed.fallback ? cooldownLeftMs(limiter, hostOf(feed.fallback)) : 0,
      );
      if (parkLeft > 6000) {
        error = describeLimiter(limiter, hostOf(feed.url)) || '上游限流，暂停抓取';
        const cached = store.readCache(dir, `world-${feed.id}`);
        if (cached && typeof cached.xml === 'string' && looksLikeFeed(cached.xml)) {
          xml = cached.xml;
          fromCache = true;
        }
      }
      if (!xml) {
        try {
          xml = await attempt(feed.url);
          saveFeedCache(dir, feed.id, xml);
          delete healthBook[feed.id];
        } catch (e) {
          error = String(e && e.message ? e.message : e).slice(0, 150);
          // Opt-in second egress: WorldMonitor's public RSS proxy. It allows ~428 hosts;
          // ours are the 14 of 21 in the allowlist. A 403 means the host is not allowed,
          // so we let the Google News leg (or cache) handle it instead of parking.
          if (cfg.worldRssProxy) {
            const proxyUrl = wmProxyUrlOf(feed.url);
            if (proxyUrl) {
              const directError = error;
              try {
                const proxied = await attempt(proxyUrl, { proxy: true });
                if (looksLikeFeed(proxied)) {
                  xml = proxied;
                  viaProxy = true;
                  error = null;
                } else {
                  const proxyError = parseWmError(proxied);
                  if (/not allowed|missing url|invalid url/i.test(proxyError)) {
                    // Not on the proxy allowlist: keep the direct error so Google
                    // News (below) still has a meaningful reason recorded.
                    error = directError;
                  } else {
                    error = `WM 代理：${proxyError}`;
                  }
                }
                if (xml) {
                  saveFeedCache(dir, feed.id, xml);
                  delete healthBook[feed.id];
                }
              } catch (eProxy) {
                error = String(eProxy && eProxy.message ? eProxy.message : eProxy).slice(0, 150);
              }
            }
          }
          // Publisher host unreachable (common behind national firewalls): retry through
          // Google News, which indexes the same articles and stays reachable.
          if (!xml && feed.fallback) {
            try {
              xml = await attempt(feed.fallback);
              saveFeedCache(dir, feed.id, xml);
              viaFallback = true;
              error = null;
              delete healthBook[feed.id];
            } catch (e2) {
              error = String(e2 && e2.message ? e2.message : e2).slice(0, 150);
            }
          }
          if (!xml) {
            healthBook[feed.id] = { failedAt: now, error };
            const cached = store.readCache(dir, `world-${feed.id}`);
            if (cached && typeof cached.xml === 'string' && looksLikeFeed(cached.xml)) {
              xml = cached.xml;
              fromCache = true;
            }
          }
        }
      }
    }
    if (!xml) {
      return { id: feed.id, name: feed.name, ok: false, error: error || '无缓存', items: [] };
    }
    try {
      const items = parseFeed(xml, feed, perFeed + 6);
      const fresh = items.filter((item) => !item.publishedMs || item.publishedMs >= cutoff);
      if (!fresh.length && !fromCache) {
        // Empty feed: report it as a source problem instead of a green chip with zero rows.
        healthBook[feed.id] = { failedAt: now, error: '解析后无可用条目' };
        return { id: feed.id, name: feed.name, ok: false, error: '解析后无可用条目', items: [] };
      }
      return {
        id: feed.id, name: feed.name, ok: true, fromCache,
        stale: fromCache, viaFallback, viaProxy, cooling, error: fromCache ? error : null,
        items: fresh.slice(0, perFeed),
      };
    } catch (e) {
      return {
        id: feed.id, name: feed.name, ok: false,
        error: String(e && e.message ? e.message : e).slice(0, 150), items: [],
      };
    }
  };

  // Bounded parallelism: sequential timeouts add up to minutes on a filtered network.
  let cursor = 0;
  const worker = async () => {
    while (cursor < feeds.length) {
      const index = cursor++;
      results[index] = await loadOne(feeds[index]);
      const gap = gapBase;
      if (gap > 0 && cursor < feeds.length) await sleep(gap);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, concurrency), feeds.length) }, () => worker()),
  );
  writeLimiter(dir, limiter);
  try {
    store.writeCache(dir, 'world-health', healthBook);
  } catch {
    /* health memory is best-effort */
  }

  // Cross-feed dedupe, in catalog order so the list stays stable between runs.
  const seen = new Set();
  for (const result of results) {
    if (!result || !result.ok || !Array.isArray(result.items)) continue;
    result.items = result.items.filter((item) => {
      const key = dedupeKeyOf(item.title);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return results;
}

/** Flatten feed results into one ranked list, interleaving sources round-robin. */
export function mergeWorld(results, limit = 24) {
  const queues = [];
  for (const result of results) {
    if (!result || !result.ok || !Array.isArray(result.items)) continue;
    if (result.items.length) queues.push({ name: result.name, items: [...result.items] });
  }
  const merged = [];
  let progress = true;
  while (merged.length < limit && progress) {
    progress = false;
    for (const queue of queues) {
      if (merged.length >= limit) break;
      const item = queue.items.shift();
      if (!item) continue;
      merged.push({ ...item, sources: [queue.name] });
      progress = true;
    }
  }
  return merged;
}

/** Free, keyless machine translation used when the host has no `translator` service.
 *  MyMemory allows a few thousand anonymous characters per day, so callers pass a cache. */
const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';

export function translationKey(title) {
  const normalized = String(title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  // The extra length suffix keeps two long headlines that share a 160-char prefix apart.
  return normalized ? `${normalized.slice(0, 160)}#${normalized.length}` : '';
}

function markdownLink(label, url) {
  const text = String(label || '').replace(/[\[\]]/g, '');
  if (!url) return text;
  return `[${text}](${String(url).replace(/\)/g, '%29')})`;
}

/** Markdown block for the digest text view and for delivered messages. */
export function renderWorldSection(world, { limit = 8 } = {}) {
  const items = world && Array.isArray(world.items) ? world.items : [];
  if (!items.length) return '';
  const lines = ['## 国际媒体', ''];
  const stampOf = (value) => {
    const text = String(value || '').trim();
    if (!text) return '';
    const ms = Date.parse(text);
    if (!Number.isFinite(ms)) return text.slice(0, 24);
    // Feeds publish RFC 822 dates; only ISO strings carry a literal 'T' separator.
    const d = new Date(ms);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  items.slice(0, limit).forEach((item, index) => {
    const title = item.titleZh || item.title;
    const original = item.titleZh && item.titleZh !== item.title ? `（${item.title}）` : '';
    const stamp = stampOf(item.publishedAt);
    const meta = [item.source, stamp].filter(Boolean).join(' · ');
    lines.push(`${index + 1}. ${markdownLink(title, item.url)}${original}${meta ? ` — ${meta}` : ''}`);
  });
  lines.push('');
  return lines.join('\n');
}

function decodeTranslationText(value) {
  return String(value || '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function myMemoryTranslate(text, { targetLanguage = 'zh', sourceLanguage = 'en', timeoutMs = 9000 } = {}) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  const pair = `${sourceLanguage || 'en'}|${targetLanguage === 'zh' ? 'zh-CN' : targetLanguage}`;
  const url = `${MYMEMORY_ENDPOINT}?q=${encodeURIComponent(trimmed.slice(0, 460))}&langpair=${encodeURIComponent(pair)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    const data = payload && payload.responseData;
    const out = data && typeof data.translatedText === 'string' ? decodeTranslationText(data.translatedText) : '';
    if (!out) throw new Error('empty translation');
    if (/^(MYMEMORY WARNING|INVALID|PLEASE SELECT|QUERY LENGTH)/i.test(out)) {
      throw new Error(out.slice(0, 80));
    }
    // A copy of the source means the engine had nothing to do with it.
    if (out.toLowerCase() === trimmed.toLowerCase()) return '';
    return out;
  } finally {
    clearTimeout(timer);
  }
}

async function hostProviderOf(translator) {
  if (!translator || typeof translator.resolve !== 'function' || typeof translator.translate !== 'function') {
    return null;
  }
  let providers = [];
  try {
    if (typeof translator.availableProviders === 'function') providers = await translator.availableProviders();
  } catch {
    providers = [];
  }
  const list = Array.isArray(providers) ? providers : [];
  const provider = list.includes('google')
    ? 'google'
    : list.includes('bing')
      ? 'bing'
      : list[0];
  return provider ? { translator, provider } : null;
}

/** Translate world headlines to Chinese.
 *  Order: host `translator` service → MyMemory (keyless) → keep the original English.
 *  `known` is an optional { key: chinese } cache that gets updated in place, and every item
 *  reports `translationVia` so the panel can say honestly where the Chinese came from. */
export async function translateWorld(
  items,
  translator,
  { targetLanguage = 'zh', concurrency = 4, known = null, allowFallback = true, maxChars = Infinity } = {},
) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return [];
  const host = await hostProviderOf(translator);
  // The keyless route is a shared public service: stay gentle instead of fanning out.
  const lanes = host ? concurrency : Math.min(concurrency, 2);
  const cache = known && typeof known === 'object' ? known : null;
  let budget = Number.isFinite(maxChars) ? Math.max(0, Number(maxChars)) : Infinity;
  const out = new Array(list.length);
  let cursor = 0;

  const translateOne = async (item) => {
    const key = translationKey(item.title);
    if (cache && key && typeof cache[key] === 'string' && cache[key]) {
      return { titleZh: cache[key], via: 'cache' };
    }
    if (host) {
      try {
        const spec = host.translator.resolve({
          text: item.title,
          targetLanguage,
          sourceLanguage: item.lang || 'en',
          provider: host.provider,
        });
        const translated = await host.translator.translate(spec);
        if (typeof translated === 'string' && translated.trim()) {
          const zh = translated.trim();
          if (cache && key) cache[key] = zh;
          return { titleZh: zh, via: 'host' };
        }
      } catch {
        /* fall through to the keyless route */
      }
    }
    if (allowFallback) {
      if (budget <= 0) return { titleZh: '', via: '' };
      try {
        budget -= String(item.title || '').length;
        const zh = await myMemoryTranslate(item.title, { targetLanguage, sourceLanguage: item.lang || 'en' });
        if (zh) {
          if (cache && key) cache[key] = zh;
          return { titleZh: zh, via: 'mymemory' };
        }
      } catch {
        /* keep the original title */
      }
    }
    return { titleZh: '', via: '' };
  };

  const worker = async () => {
    while (cursor < list.length) {
      const index = cursor++;
      const item = list[index];
      const { titleZh, via } = await translateOne(item);
      out[index] = titleZh
        ? { ...item, titleZh, translated: true, translationVia: via }
        : { ...item, translated: false, translationVia: '' };
    }
  };
  await Promise.all(Array.from({ length: Math.min(lanes, list.length) }, () => worker()));
  return out;
}
