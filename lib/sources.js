/** Free 60s API sources, source health, cross-source dedupe and digest rendering. */
import { clockOf, stateDirOf } from './config.js';
import * as store from './state.js';
import {
  cooldownLeftMs, describeLimiter, hostOf, markRequest, noteFailure, noteSuccess,
  readLimiter, waitMs, writeLimiter,
} from './ratelimit.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/** Beyond this, waiting inside one run is pointless: serve the cache and let the host cool down. */
const MAX_IN_RUN_WAIT_MS = 6000;

const SOURCE_DEFS = {
  '60s': { name: '每日60秒', path: '/v2/60s', kind: 'news' },
  zhihu: { name: '知乎热榜', path: '/v2/zhihu', kind: 'hot' },
  baidu: { name: '百度热搜', path: '/v2/baidu/hot', kind: 'hot' },
  weibo: { name: '微博热搜', path: '/v2/weibo', kind: 'hot' },
  toutiao: { name: '今日头条', path: '/v2/toutiao', kind: 'hot' },
  douyin: { name: '抖音热榜', path: '/v2/douyin', kind: 'hot' },
};

export function sourceName(id) {
  return SOURCE_DEFS[id] ? SOURCE_DEFS[id].name : id;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, { headers = {}, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      const suffix = res.status === 429 ? '（限流）' : '';
      const error = new Error(`HTTP ${res.status}${suffix}`);
      error.status = res.status;
      const retryAfter = Number(res.headers.get('retry-after'));
      if (Number.isFinite(retryAfter) && retryAfter >= 0) error.retryAfter = retryAfter;
      throw error;
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Error('返回不是合法 JSON');
    }
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('请求超时');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function cleanText(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim();
}

function formatHot(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return cleanText(value);
  if (n >= 1e8) return `${(n / 1e8).toFixed(1)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  return String(n);
}

/** Normalize one hot-list entry; shapes differ per source, so accept common aliases. */
function toItem(id, entry) {
  if (typeof entry === 'string') return { title: cleanText(entry), url: '', hot: '', desc: '' };
  if (!entry || typeof entry !== 'object') return null;
  const title = cleanText(entry.title || entry.word || entry.name || entry.query || entry.content || entry.question);
  if (!title) return null;
  let url = cleanText(entry.link || entry.url || entry.mobileUrl || entry.h5url || '');
  if (!url && id === 'weibo') url = `https://s.weibo.com/weibo?q=${encodeURIComponent(title)}`;
  const rawHot =
    entry.hot_value_desc || entry.score_desc || entry.hot_value || entry.hotValue || entry.hot || entry.num || entry.heat || '';
  const hot = typeof rawHot === 'number' || /^\d+$/.test(String(rawHot)) ? formatHot(rawHot) : cleanText(rawHot);
  const desc = cleanText(entry.detail || entry.desc || entry.description || '');
  return { title, url, hot, desc };
}

function parseSource(id, payload) {
  if (!payload || typeof payload !== 'object') throw new Error('响应为空');
  if (payload.code !== undefined && Number(payload.code) !== 200) {
    throw new Error(`接口返回 ${payload.code}${payload.message ? `：${payload.message}` : ''}`);
  }
  const data = payload.data;
  if (id === '60s') {
    const news = Array.isArray(data && data.news) ? data.news.map(cleanText).filter(Boolean) : [];
    if (!news.length) throw new Error('每日60秒没有返回内容');
    return { news, items: [], briefDate: data && data.date ? String(data.date) : '' };
  }
  if (!Array.isArray(data)) throw new Error('热榜数据格式异常');
  const items = [];
  const seen = new Set();
  for (const entry of data) {
    const item = toItem(id, entry);
    if (!item || seen.has(item.title)) continue;
    seen.add(item.title);
    items.push(item);
    if (items.length >= 40) break;
  }
  return { news: [], items };
}

/**
 * Fetch configured sources sequentially (gentle on the shared public instance).
 * On HTTP 429 stop issuing further requests and fall back to cached payloads.
 */
export async function fetchAllSources(cfg, { forceFresh = false } = {}) {
  const dir = stateDirOf(cfg);
  const results = [];
  const limiter = readLimiter(dir);
  const host = hostOf(cfg.baseUrl);
  const ids = cfg.sources.filter((id) => SOURCE_DEFS[id]);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const def = SOURCE_DEFS[id];
    const cached = store.readCache(dir, id);
    const cacheFresh =
      cached && cached.fetchedAt && Date.now() - cached.fetchedAt < cfg.cacheMinutes * 60 * 1000;

    if (!forceFresh && cacheFresh) {
      try {
        const parsed = parseSource(id, cached.payload);
        results.push({ id, name: def.name, ok: true, fromCache: true, fetchedAt: cached.fetchedAt, ...parsed });
        continue;
      } catch {
        /* stale or bad cache: fall through to network */
      }
    }

    // The host's own refusals decide the pace: if it parked us, serve the cache instead of
    // hammering it; otherwise wait exactly as long as the learned gap asks for.
    const cooldown = cooldownLeftMs(limiter, host);
    if (cooldown > MAX_IN_RUN_WAIT_MS) {
      let parsed = null;
      if (cached) {
        try { parsed = parseSource(id, cached.payload); } catch { parsed = null; }
      }
      const note = describeLimiter(limiter, host);
      if (parsed) {
        results.push({ id, name: def.name, ok: true, fromCache: true, stale: true, fetchedAt: cached.fetchedAt, note, ...parsed });
      } else {
        results.push({ id, name: def.name, ok: false, error: note || '上游限流，已跳过', items: [], news: [] });
      }
      continue;
    }
    // Also applies to the first source: the gap is measured from the last request to this host,
    // which may have happened in a previous run seconds ago.
    const wait = Math.min(waitMs(limiter, host, cfg.requestGapMs), MAX_IN_RUN_WAIT_MS);
    if (wait > 0) await sleep(wait);
    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        markRequest(limiter, host);
        const payload = await fetchJson(`${cfg.baseUrl}${def.path}`);
        const parsed = parseSource(id, payload);
        store.writeCache(dir, id, { fetchedAt: Date.now(), payload });
        noteSuccess(limiter, host, cfg.requestGapMs);
        writeLimiter(dir, limiter);
        results.push({ id, name: def.name, ok: true, fetchedAt: Date.now(), ...parsed });
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
        noteFailure(limiter, host, {
          status: Number(e && e.status) || 0,
          retryAfterMs: e && e.retryAfter ? e.retryAfter * 1000 : 0,
          baseGapMs: cfg.requestGapMs,
        });
        writeLimiter(dir, limiter);
        if (e && (e.status === 429 || e.status === 503) && attempt === 0) {
          const wait = Math.min((e.retryAfter || 3) * 1000 + 800, 15000);
          await sleep(wait);
          continue;
        }
        break;
      }
    }
    if (lastError === null) continue;
    try {
      const message = cleanText(lastError && lastError.message ? lastError.message : lastError).slice(0, 200);
      const pacing = describeLimiter(limiter, host);
      let parsed = null;
      if (cached) {
        try { parsed = parseSource(id, cached.payload); } catch { parsed = null; }
      }
      if (parsed) {
        results.push({
          id, name: def.name, ok: true, fromCache: true, stale: true,
          fetchedAt: cached.fetchedAt, note: pacing ? `${message}；${pacing}` : message, ...parsed,
        });
      } else {
        results.push({ id, name: def.name, ok: false, error: message, items: [], news: [] });
      }
    } catch (e) {
      results.push({ id, name: def.name, ok: false, error: cleanText(e && e.message ? e.message : e).slice(0, 200), items: [], news: [] });
    }
  }
  return results;
}

export function normalizeTitle(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[，。！？；：、“”‘’（）【】《》〈〉·—\-_.,!?;:'"()\[\]{}<>|\\/]/g, '');
}

function bigrams(value) {
  const set = new Set();
  for (let i = 0; i < value.length - 1; i++) set.add(value.slice(i, i + 2));
  return set;
}

export function titleSimilarity(a, b) {
  const left = bigrams(normalizeTitle(a));
  const right = bigrams(normalizeTitle(b));
  if (!left.size || !right.size) return normalizeTitle(a) === normalizeTitle(b) ? 1 : 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared++;
  return shared / (left.size + right.size - shared);
}

/** Merge hot items across sources round-robin (so every source appears), dropping near-duplicate stories. */
export function mergeItems(results, limit, threshold = 0.62) {
  const queues = [];
  for (const result of results) {
    if (!result || !result.ok || !Array.isArray(result.items)) continue;
    const name = result.name || result.id;
    const items = [];
    for (const raw of result.items) {
      const title = cleanText(raw && raw.title);
      if (!title) continue;
      items.push({ ...raw, title });
      if (items.length >= 20) break;
    }
    if (items.length) queues.push({ name, items });
  }
  const merged = [];
  let progress = true;
  while (merged.length < limit && progress) {
    progress = false;
    for (const queue of queues) {
      if (merged.length >= limit) break;
      while (queue.items.length) {
        const item = queue.items.shift();
        const normalized = normalizeTitle(item.title);
        let duplicate = null;
        for (const existing of merged) {
          if (existing.normalized === normalized || titleSimilarity(existing.title, item.title) >= threshold) {
            duplicate = existing;
            break;
          }
        }
        if (duplicate) {
          if (queue.name && !duplicate.sources.includes(queue.name)) duplicate.sources.push(queue.name);
          continue;
        }
        merged.push({
          title: item.title,
          url: item.url || '',
          hot: item.hot || '',
          desc: item.desc || '',
          source: queue.name,
          sources: [queue.name],
          normalized,
        });
        progress = true;
        break;
      }
    }
  }
  return merged.slice(0, limit);
}

function sourceTag(item) {
  return (item.sources && item.sources.length ? item.sources : [item.source]).filter(Boolean).join(' / ');
}

function markdownLink(title, url) {
  return url ? `[${title}](${url})` : title;
}

export function renderDigest({ cfg, date, generatedAt, items, news, sourceHealth }) {
  const clock = clockOf(generatedAt, cfg).label;
  const zone = cfg.timezone ? cfg.timezone : '本地时间';
  const okNames = sourceHealth.filter((h) => h.ok).map((h) => h.name);
  const lines = [];
  lines.push(`# 此刻热点速报 · ${date}`);
  lines.push('');
  lines.push(`> 数据截至 ${clock}（${zone}）｜来源：${okNames.length ? okNames.join(' / ') : '暂无可用源'}`);
  lines.push('');

  if (news.length) {
    lines.push('## 今日要闻');
    lines.push('');
    for (const entry of news) lines.push(`- ${entry}`);
    lines.push('');
  }

  if (items.length) {
    lines.push('## 全网热榜');
    lines.push('');
    items.forEach((item, index) => {
      const meta = [sourceTag(item), item.hot].filter(Boolean).join(' · ');
      lines.push(`${index + 1}. ${markdownLink(item.title, item.url)}${meta ? ` — ${meta}` : ''}`);
    });
    lines.push('');
  }

  if (!news.length && !items.length) {
    lines.push('今日所有新闻源均不可用，暂无速报内容。请稍后重试或检查网络。');
    lines.push('');
  }

  lines.push('---');
  lines.push('');
  lines.push(
    '源状态：' +
      sourceHealth
        .map((h) => {
          if (h.ok) return `${h.name}${h.stale ? `（缓存${h.note ? `：${h.note}` : ''}）` : ''}`;
          return `${h.name}（失败${h.error ? `：${h.error}` : ''}）`;
        })
        .join(' · '),
  );
  lines.push('');
  lines.push('说明：内容来自第三方热榜接口，仅作资讯线索，点击链接查看原文核实。');
  return lines.join('\n');
}

export function buildDigest({ cfg, date, generatedAt, sourceResults }) {
  const results = Array.isArray(sourceResults) ? sourceResults : [];
  let news = [];
  const brief = results.find((r) => r && r.id === '60s' && r.ok && Array.isArray(r.news) && r.news.length);
  if (brief) news = brief.news.slice(0, cfg.newsCount);

  const items = mergeItems(results, cfg.itemCount);
  const sourceHealth = results.map((r) => ({
    id: r.id,
    name: r.name || sourceName(r.id),
    ok: !!r.ok,
    stale: !!r.stale,
    fromCache: !!r.fromCache,
    error: r.ok ? undefined : r.error || '未知错误',
    note: r.ok ? r.note : undefined,
    count:
      Array.isArray(r.items) && r.items.length
        ? r.items.length
        : Array.isArray(r.news)
          ? r.news.length
          : 0,
  }));

  const markdown = renderDigest({ cfg, date, generatedAt, items, news, sourceHealth });
  return {
    date,
    generatedAt: generatedAt instanceof Date ? generatedAt.toISOString() : String(generatedAt),
    title: `此刻热点速报 · ${date}`,
    markdown,
    items: items.map(({ title, url, hot, source, sources }) => ({ title, url, hot, source, sources })),
    news,
    sourceHealth,
  };
}
