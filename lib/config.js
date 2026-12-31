/** Config defaults, normalization and timezone helpers (no dependencies). */
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_BASE_URL = 'https://60s-api.viki.moe';
export const DEFAULT_ZHIHU_BASE_URL = 'https://developer.zhihu.com';
export const SOURCE_IDS = ['60s', 'zhihu', 'baidu', 'weibo', 'toutiao', 'douyin'];
export const DEFAULT_SOURCES = ['60s', 'zhihu', 'baidu', 'weibo'];
export const TARGET_TYPES = new Set(['webhook', 'serverchan', 'bark']);
/** Panel font stacks; `auto` inherits the host UI font. */
export const FONT_FAMILIES = {
  auto: '',
  sans: 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: 'Georgia, "Songti SC", "SimSun", "Noto Serif SC", serif',
  mono: 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace',
};

/** Split a free-text topic box (commas / semicolons / newlines) into a clean, capped list. */
export function normalizeTopics(value, limit = 20) {
  const parts = Array.isArray(value) ? value : String(value == null ? '' : value).split(/[,，;；\n]/);
  const out = [];
  for (const part of parts) {
    const text = String(part || '').trim();
    if (!text || text.length > 40) continue;
    if (!out.some((existing) => existing.toLowerCase() === text.toLowerCase())) out.push(text);
    if (out.length >= limit) break;
  }
  return out;
}

function str(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

function int(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Reading font size in px (11–20); 0 means "follow the host font size". */
function fontSizeOf(value) {
  if (value == null || value === '') return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(20, Math.max(11, Math.round(n)));
}

export function stateDirOf(cfg) {
  if (cfg && cfg.stateDir) return cfg.stateDir;
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'daily-news');
}

export function normalizeConfig(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(String(c.time || ''));
  const validTime =
    timeMatch && Number(timeMatch[1]) <= 23 && Number(timeMatch[2]) <= 59
      ? `${String(Number(timeMatch[1])).padStart(2, '0')}:${timeMatch[2]}`
      : '08:00';
  const time = validTime;
  const sourcesRaw = Array.isArray(c.sources) ? c.sources.map(String) : DEFAULT_SOURCES;
  const sources = sourcesRaw.filter((s, i, a) => SOURCE_IDS.includes(s) && a.indexOf(s) === i);
  const worldSourcesRaw = Array.isArray(c.worldSources) ? c.worldSources.map(String) : [];
  const worldSources = worldSourcesRaw.filter((s, i, a) => a.indexOf(s) === i);
  const focusTopics = normalizeTopics(c.focusTopics);
  const targetsRaw = Array.isArray(c.targets) ? c.targets : [];
  const targets = [];
  for (const t of targetsRaw) {
    if (!t || typeof t !== 'object' || !TARGET_TYPES.has(String(t.type || ''))) continue;
    targets.push({
      type: String(t.type),
      url: str(t.url),
      key: str(t.key),
      server: str(t.server),
    });
  }
  const queriesRaw = Array.isArray(c.zhihuQueries) ? c.zhihuQueries : ['今日热点'];
  const zhihuQueries = queriesRaw.map((q) => str(q)).filter(Boolean).slice(0, 5);
  const baseUrl = str(c.baseUrl, DEFAULT_BASE_URL).replace(/\/+$/, '') || DEFAULT_BASE_URL;
  const zhihuBaseUrl = str(c.zhihuBaseUrl, DEFAULT_ZHIHU_BASE_URL).replace(/\/+$/, '') || DEFAULT_ZHIHU_BASE_URL;
  const timezone = /^UTC[+-]\d{1,2}(:\d{2})?$/.test(String(c.timezone || '')) ? String(c.timezone) : '';
  const fontFamily = Object.prototype.hasOwnProperty.call(FONT_FAMILIES, String(c.fontFamily || ''))
    ? String(c.fontFamily)
    : 'auto';
  return {
    enabled: c.enabled !== false,
    time,
    timezone,
    itemCount: int(c.itemCount, 20, 3, 30),
    newsCount: int(c.newsCount, 8, 0, 15),
    sources: sources.length ? sources : DEFAULT_SOURCES,
    baseUrl,
    cacheMinutes: int(c.cacheMinutes, 360, 0, 1440),
    requestGapMs: int(c.requestGapMs, 3000, 0, 15000),
    zhihuSecret: str(c.zhihuSecret),
    zhihuQueries: zhihuQueries.length ? zhihuQueries : ['今日热点'],
    zhihuCount: int(c.zhihuCount, 5, 1, 10),
    zhihuBaseUrl,
    worldEnabled: c.worldEnabled !== false,
    worldMaxAgeHours: int(c.worldMaxAgeHours, 96, 6, 720),
    worldPerFeed: int(c.worldPerFeed, 6, 1, 15),
    worldRequestGapMs: int(c.worldRequestGapMs, 250, 0, 5000),
    worldRssProxy: c.worldRssProxy === true,
    worldTranslation: c.worldTranslation !== false,
    worldSources,
    focusTopics,
  fontSize: fontSizeOf(c.fontSize),
    fontFamily,
    stateDir: str(c.stateDir),
    agentTool: c.agentTool !== false,
    targets,
  };
}

/** Parse "UTC+8" / "UTC-5" / "UTC+5:30"; null means host local time. */
export function tzOffsetMs(cfg) {
  const m = /^UTC([+-])(\d{1,2})(?::(\d{2}))?$/.exec(cfg && cfg.timezone ? cfg.timezone : '');
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] || 0)) * 60000;
}

function shifted(date, cfg) {
  const offset = tzOffsetMs(cfg);
  return offset === null ? { d: date, utc: false } : { d: new Date(date.getTime() + offset), utc: true };
}

export function dateKeyOf(date, cfg) {
  const { d, utc } = shifted(date, cfg);
  const y = utc ? d.getUTCFullYear() : d.getFullYear();
  const mo = (utc ? d.getUTCMonth() : d.getMonth()) + 1;
  const da = utc ? d.getUTCDate() : d.getDate();
  return `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
}

export function clockOf(date, cfg) {
  const { d, utc } = shifted(date, cfg);
  const h = utc ? d.getUTCHours() : d.getHours();
  const mi = utc ? d.getUTCMinutes() : d.getMinutes();
  return { hours: h, minutes: mi, label: `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}` };
}

export function parseHHMM(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value || '');
  if (!m) return { hours: 8, minutes: 0, minutesOfDay: 480 };
  const hours = Math.min(23, Math.max(0, Number(m[1])));
  const minutes = Math.min(59, Math.max(0, Number(m[2])));
  return { hours, minutes, minutesOfDay: hours * 60 + minutes };
}

/** Time of `date` in the configured zone, as minutes after midnight. */
export function minutesOfDay(date, cfg) {
  const { hours, minutes } = clockOf(date, cfg);
  return hours * 60 + minutes;
}

/** ISO timestamp for the next scheduled run after `now` in the configured zone. */
export function nextRunAt(now, cfg) {
  const scheduled = parseHHMM(cfg.time);
  const nowMin = minutesOfDay(now, cfg);
  const offset = tzOffsetMs(cfg);
  const base = offset === null ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : new Date(now.getTime() + offset);
  const y = offset === null ? base.getFullYear() : base.getUTCFullYear();
  const mo = offset === null ? base.getMonth() : base.getUTCMonth();
  const da = offset === null ? base.getDate() : base.getUTCDate();
  let targetMs;
  if (offset === null) {
    targetMs = new Date(y, mo, da, scheduled.hours, scheduled.minutes, 0, 0).getTime();
  } else {
    targetMs = Date.UTC(y, mo, da, scheduled.hours, scheduled.minutes, 0, 0) - offset;
  }
  if (nowMin >= scheduled.minutesOfDay && targetMs <= now.getTime()) {
    targetMs += 24 * 3600 * 1000;
  }
  return new Date(targetMs).toISOString();
}
