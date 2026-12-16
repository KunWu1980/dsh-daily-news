import { clockOf } from './config.js';

/** Parse the heat labels the hot lists use: 780.86w, 1504 万热度, 113.1万, plain numbers. */
export function parseHot(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const text = String(value == null ? '' : value).trim();
  if (!text) return 0;
  const match = /(\d+(?:\.\d+)?)\s*(亿|万|w|W|k|K|m|M)?/.exec(text);
  if (!match) return 0;
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return 0;
  const unit = match[2];
  if (!unit) return n;
  switch (unit.toLowerCase()) {
    case '亿': return n * 1e8;
    case '万': return n * 1e4;
    case 'w': return n * 1e4;
    case 'k': return n * 1e3;
    case 'm': return n * 1e6;
    default: return n;
  }
}

function normalizeText(value) {
  return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Focus topics are free text: split on commas/newlines, trim, dedupe, keep the order. */
export function normalizeFocusTopics(value) {
  const list = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[,，;；\n]/);
  const out = [];
  for (const entry of list) {
    const text = String(entry || '').trim();
    if (!text || text.length > 40) continue;
    if (!out.some((existing) => existing.toLowerCase() === text.toLowerCase())) out.push(text);
    if (out.length >= 20) break;
  }
  return out;
}

function focusHits(item, topics) {
  if (!topics.length) return [];
  const haystack = normalizeText([item.title, item.titleZh, item.subtitle, item.desc].filter(Boolean).join(' '));
  if (!haystack) return [];
  const hits = [];
  for (const topic of topics) {
    if (haystack.includes(normalizeText(topic))) hits.push(topic);
    if (hits.length >= 2) break;
  }
  return hits;
}

function ageHoursOf(ms, now) {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.max(0, (now - ms) / 3600000);
}

/**
 * Fuse Chinese hot lists, world agency stories and the daily brief into one ranked feed.
 * Score = focus hits (dominant) + normalised heat + freshness, with a per-source cap so a
 * single hot list cannot occupy the whole top 20.
 */
export function fuseItems({ cnItems = [], worldItems = [], news = [], limit = 20, focusTopics = [], now = Date.now() } = {}) {
  const topics = normalizeFocusTopics(focusTopics);
  const candidates = [];

  // Heat is only comparable inside one source, so normalise per source.
  const maxBySource = new Map();
  for (const item of Array.isArray(cnItems) ? cnItems : []) {
    const source = String(item.source || '热榜');
    const hot = parseHot(item.hot);
    maxBySource.set(source, Math.max(maxBySource.get(source) || 0, hot));
  }

  for (const item of Array.isArray(cnItems) ? cnItems : []) {
    if (!item || !item.title) continue;
    const source = String(item.source || '热榜');
    const hot = parseHot(item.hot);
    const max = maxBySource.get(source) || 0;
    candidates.push({
      title: item.title,
      subtitle: '',
      url: item.url || '',
      source,
      sources: Array.isArray(item.sources) && item.sources.length ? item.sources : [source],
      hot: item.hot || '',
      hotValue: hot,
      hotScore: max > 0 ? hot / max : 0,
      publishedAt: '',
      ts: now,
      lang: 'zh',
      kind: 'hot',
      desc: item.desc || '',
    });
  }

  for (const item of Array.isArray(worldItems) ? worldItems : []) {
    if (!item || !(item.titleZh || item.title)) continue;
    const translated = !!(item.titleZh && item.translated);
    const ts = Date.parse(item.publishedAt || '') || 0;
    candidates.push({
      title: item.titleZh || item.title,
      subtitle: translated ? item.title : '',
      url: item.url || '',
      source: item.source || '国际媒体',
      sources: [item.source || '国际媒体'],
      hot: '',
      hotValue: 0,
      // Wire stories carry no heat number; a small floor keeps fresh world news
      // competitive with a mid-sized domestic trend instead of always trailing it.
      hotScore: 0.35,
      publishedAt: item.publishedAt || '',
      ts: ts || now,
      lang: item.lang || 'en',
      kind: 'world',
      desc: '',
    });
  }

  for (const text of Array.isArray(news) ? news : []) {
    const title = String(text || '').trim();
    if (!title) continue;
    candidates.push({
      title,
      subtitle: '',
      // The daily brief is plain text; point it at a search so the row stays clickable.
      url: 'https://www.baidu.com/s?wd=' + encodeURIComponent(title.slice(0, 60)),
      source: '每日60秒',
      sources: ['每日60秒'],
      hot: '',
      hotValue: 0,
      hotScore: 0.45,
      publishedAt: '',
      ts: now,
      lang: 'zh',
      kind: 'brief',
      desc: '',
    });
  }

  const kindBonus = { brief: 0.35, hot: 0.15, world: 0.45 };
  for (const item of candidates) {
    const hits = focusHits(item, topics);
    const age = ageHoursOf(item.ts, now);
    const recency = Math.max(0, 1 - age / 72);
    item.focus = hits;
    item.score =
      hits.length * 4
      + item.hotScore * 1.6
      + recency * 1.2
      + (kindBonus[item.kind] || 0);
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.hotValue !== a.hotValue) return b.hotValue - a.hotValue;
    return a.title.localeCompare(b.title);
  });

  const compare = (a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.hotValue !== a.hotValue) return b.hotValue - a.hotValue;
    return a.title.localeCompare(b.title);
  };

  // Diversity: no source may take more than a third of the list (focus matches exempt).
  const perSourceCap = Math.max(2, Math.ceil(limit / 3));
  const used = new Map();
  const picked = [];
  const chosen = new Set();
  const take = (item) => {
    const count = used.get(item.source) || 0;
    if (count >= perSourceCap && !item.focus.length) return false;
    used.set(item.source, count + 1);
    picked.push(item);
    chosen.add(item);
    return true;
  };

  // World stories carry no heat number and the brief is editor text, so pure scoring would
  // push both out. Reserve a slice of the list for each kind before the general fill.
  for (const kind of ['brief', 'world']) {
    let quota = Math.min(
      candidates.filter((item) => item.kind === kind).length,
      Math.max(1, Math.round(limit / 5)),
    );
    for (const item of candidates) {
      if (quota <= 0 || picked.length >= limit) break;
      if (item.kind !== kind || chosen.has(item)) continue;
      if (take(item)) quota -= 1;
    }
  }

  for (const item of candidates) {
    if (picked.length >= limit) break;
    if (chosen.has(item)) continue;
    take(item);
  }

  picked.sort(compare);

  // Pure score sorting stacks every kind in its own block (domestic heat always wins the
  // top, world/brief always the tail). Weave the ranked pools so the list actually reads
  // as one mixed feed: three domestic, then a world story, then a brief, and so on.
  const pools = { hot: [], world: [], brief: [] };
  // Watch-topic matches lead the list: that is what the user asked to see first.
  const lead = picked.filter((item) => item.focus.length).slice(0, 3);
  for (const item of picked) {
    if (lead.includes(item)) continue;
    (pools[item.kind] || pools.hot).push(item);
  }
  const pattern = ['hot', 'hot', 'hot', 'world', 'brief'];
  const woven = lead.slice();
  for (let i = 0; woven.length < picked.length && i < picked.length * 4; i += 1) {
    const want = pattern[i % pattern.length];
    const order = [want, 'hot', 'world', 'brief'];
    let next = null;
    for (const kind of order) {
      if (pools[kind] && pools[kind].length) { next = pools[kind].shift(); break; }
    }
    if (!next) break;
    woven.push(next);
  }

  return woven.map((item, index) => ({
    rank: index + 1,
    title: item.title,
    subtitle: item.subtitle,
    url: item.url,
    source: item.source,
    sources: item.sources,
    hot: item.hot,
    publishedAt: item.publishedAt,
    lang: item.lang,
    kind: item.kind,
    focus: item.focus,
    score: Number(item.score.toFixed(2)),
  }));
}

function markdownLink(label, url) {
  const text = String(label || '').replace(/[\[\]]/g, '');
  if (!url) return text;
  return `[${text}](${String(url).replace(/\)/g, '%29')})`;
}

function stampOf(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) return text.slice(0, 24);
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** One fused list for the text view and for every delivery target. */
export function renderFusedDigest({ cfg, date, generatedAt, items = [], sourceHealth = [] }) {
  const clock = clockOf(generatedAt, cfg).label;
  const zone = cfg.timezone ? cfg.timezone : '本地时间';
  const okNames = (sourceHealth || []).filter((h) => h.ok).map((h) => h.name);
  const lines = [];
  lines.push(`# 此刻热点速报 · ${date}`);
  lines.push('');
  lines.push(`> 数据截至 ${clock}（${zone}）｜来源：${okNames.length ? okNames.join(' / ') : '暂无可用源'}`);
  lines.push('');
  if (items.length) {
    lines.push('## 今日热点');
    lines.push('');
    items.forEach((item, index) => {
      const meta = [item.source, item.hot, stampOf(item.publishedAt)].filter(Boolean).join(' · ');
      const focus = Array.isArray(item.focus) && item.focus.length ? `〔关注：${item.focus.join('、')}〕` : '';
      lines.push(`${index + 1}. ${markdownLink(item.title, item.url)}${focus}${meta ? ` — ${meta}` : ''}`);
      if (item.subtitle) lines.push(`   ${item.subtitle}`);
    });
    lines.push('');
  } else {
    lines.push('今日所有新闻源均不可用，暂无速报内容。请稍后重试或检查网络。');
    lines.push('');
  }
  lines.push('---');
  lines.push('');
  lines.push('源状态：' + (sourceHealth || []).map((h) => {
    if (h.ok) return `${h.name}${h.stale ? `（缓存${h.note ? `：${h.note}` : ''}）` : ''}`;
    return `${h.name}（失败${h.error ? `：${h.error}` : ''}）`;
  }).join(' · '));
  lines.push('');
  lines.push('说明：内容来自第三方热榜与公开 RSS，仅作资讯线索，点击链接查看原文核实。');
  lines.push('');
  return lines.join('\n');
}
