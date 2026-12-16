/** dsh-daily-news — scheduled Chinese hot-topic digest for DeepSeek Harness. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  normalizeConfig,
  stateDirOf,
  dateKeyOf,
  minutesOfDay,
  parseHHMM,
  nextRunAt,
} from './lib/config.js';
import * as store from './lib/state.js';
import { fetchAllSources, buildDigest } from './lib/sources.js';
import { fetchZhihuSearch, zhihuSecretOf } from './lib/zhihu.js';
import { fetchWorldFeeds, mergeWorld, translateWorld } from './lib/world.js';
import { fuseItems, renderFusedDigest } from './lib/fusion.js';
import { deliverAll } from './lib/deliver.js';
import { registerApi } from './lib/api.js';

export const name = 'daily-news';

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8')).version || '';
  } catch {
    return '';
  }
})();

// Keys the panel may persist as an overlay in stateDir/panel-config.json.
// Everything else (targets, baseUrl, queries, ...) stays in the user's patch config.
const PERSIST_KEYS = [
  'enabled', 'time', 'itemCount', 'newsCount', 'sources', 'zhihuSecret',
  'worldEnabled', 'worldTranslation', 'worldSources', 'focusTopics',
  'fontSize', 'fontFamily',
];
/** Daily ceiling for the keyless translation route, in source characters. */
const KEYLESS_DAILY_CHARS = 4500;
/** Per-run slice of that ceiling, so one impatient refresh cannot eat the whole day. */
const KEYLESS_RUN_CHARS = 1600;

function maskConfig(cfg) {
  return {
    ...cfg,
    zhihuSecret: cfg.zhihuSecret ? '•••' : '',
    // Never expose delivery URLs/keys: they often embed tokens. Only the count is shown.
    targets: cfg.targets.map((t) => ({ type: t.type })),
  };
}

function toolDefinition({ getLive, runNow, redeliver, getStatusPayload }) {
  return {
    name: 'daily_news',
    description:
      '此刻热点速报（中文）：run 生成或查看今日速报；redo 强制重新生成；status 查看状态与源健康；deliver 重投今日速报到已配置渠道。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['run', 'redo', 'status', 'deliver'],
          description: 'run | redo | status | deliver，默认 run',
        },
      },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute(args) {
      const action = String((args && args.action) || 'run').toLowerCase();
      const live = getLive();
      const dir = stateDirOf(live);
      const today = dateKeyOf(new Date(), live);
      if (action === 'status') {
        const payload = getStatusPayload(today);
        return JSON.stringify(
          {
            date: today,
            enabled: live.enabled,
            time: live.time,
            timezone: live.timezone || 'local',
            nextRun: payload.nextRun,
            lastRunDate: payload.state?.lastRunDate || null,
            lastRunAt: payload.state?.lastRunAt || null,
            lastStatus: payload.state?.lastStatus || null,
            zhihuConfigured: !!zhihuSecretOf(live),
            sourceHealth: payload.state?.sourceHealth || null,
            targets: live.targets.length,
            digests: payload.dates.slice(0, 7),
          },
          null,
          2,
        );
      }
      if (action === 'deliver') {
        const digest = store.readDigest(dir, today);
        if (!digest) return '今天还没有速报，请先执行 run。';
        if (!live.targets.length) return '未配置投递渠道；可在插件配置的 targets 中添加 webhook / serverchan / bark。';
        const delivery = await redeliver();
        return JSON.stringify(delivery, null, 2);
      }
      const force = action === 'redo';
      const result = await runNow(force ? 'redo' : 'agent', { force, silent: false });
      if (result.skipped) {
        return result.digest ? result.digest.markdown : `已跳过：${result.reason}`;
      }
      if (!result.ok) return `速报生成失败：${result.error || '未知错误'}`;
      const parts = [result.digest.markdown];
      if (result.delivery && result.delivery.total) {
        parts.push(
          '',
          `投递：${result.delivery.okCount}/${result.delivery.total} 个渠道成功` +
            (result.delivery.results || [])
              .filter((r) => !r.ok)
              .map((r) => `（${r.type} 失败：${r.error}）`)
              .join(''),
        );
      }
      return parts.join('\n');
    },
  };
}

export function apply(ctx, rawConfig) {
  const log = (...args) => {
    try { console.log('[daily-news]', ...args); } catch { /* ignore */ }
    try { ctx.logger && ctx.logger(name).info(...args); } catch { /* optional */ }
  };

  let live = normalizeConfig(rawConfig);
  // Optional host translation service (Google/Bing anonymous routes need no API key).
  // A nested `inject` scope activates only when the service exists, so this plugin still
  // loads in profiles without a translator; the getter stays lazy for installs where the
  // service mounts after this plugin.
  let translatorRef = null;
  try {
    ctx.inject(['translator'], (sctx) => {
      translatorRef = sctx.translator || null;
      sctx.effect(() => () => { translatorRef = null; });
    });
  } catch {
    translatorRef = null;
  }
  const translatorOf = () => {
    try {
      const found = translatorRef
        || (ctx.get && typeof ctx.get === 'function' ? ctx.get('translator') : null);
      return found && typeof found.resolve === 'function' && typeof found.translate === 'function' ? found : null;
    } catch {
      return null;
    }
  };
  const dir = () => stateDirOf(live);
  try {
    fs.mkdirSync(dir(), { recursive: true });
    const saved = store.loadPanelConfig(dir());
    if (saved && typeof saved === 'object') live = normalizeConfig({ ...live, ...saved });
    fs.mkdirSync(dir(), { recursive: true });
  } catch (e) {
    log('state directory or panel config unavailable:', e && e.message);
  }

  let running = null;

  const getLive = () => live;

  function getStatusPayload(requestedDate) {
    const now = new Date();
    const today = dateKeyOf(now, live);
    const st = store.readState(dir()) || {};
    const dates = store.listDigestDates(dir());
    const want = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate || '')
      ? requestedDate
      : dates.includes(today)
        ? today
        : dates[0] || today;
    const digest = store.readDigest(dir(), want);
    return {
      version: VERSION,
      now: now.toISOString(),
      today,
      config: maskConfig(live),
      targetsCount: live.targets.length,
      zhihuConfigured: !!zhihuSecretOf(live),
      zhihuFromEnv: !live.zhihuSecret && !!process.env.ZHIHU_ACCESS_SECRET,
      state: {
        lastRunDate: st.lastRunDate || null,
        lastAttemptDate: st.lastAttemptDate || null,
        lastRunAt: st.lastRunAt || null,
        lastStatus: st.lastStatus || null,
        lastError: st.lastError || null,
        sourceHealth: st.sourceHealth || null,
        delivery: st.delivery || null,
      },
      dates,
      digest: digest
        ? {
            date: digest.date,
            generatedAt: digest.generatedAt,
            title: digest.title,
            markdown: digest.markdown,
            // Structured fields feed the newsroom board; markdown stays as a fallback.
            news: Array.isArray(digest.news) ? digest.news.slice(0, 15) : [],
            items: Array.isArray(digest.items)
              ? digest.items.slice(0, 30).map((item) => ({
                  title: String(item.title || ''),
                  url: String(item.url || ''),
                  hot: String(item.hot || ''),
                  sources: Array.isArray(item.sources) ? item.sources.slice(0, 4) : [],
                }))
              : [],
            itemCount: Array.isArray(digest.items) ? digest.items.length : 0,
            newsCount: Array.isArray(digest.news) ? digest.news.length : 0,
            // Fused feed (hot lists + world + brief), already ranked on the host.
            fused: Array.isArray(digest.fused)
              ? digest.fused.slice(0, 40).map((item) => ({
                  rank: item.rank,
                  title: String(item.title || ''),
                  subtitle: String(item.subtitle || ''),
                  url: String(item.url || ''),
                  source: String(item.source || ''),
                  hot: String(item.hot || ''),
                  publishedAt: String(item.publishedAt || ''),
                  lang: String(item.lang || ''),
                  kind: String(item.kind || ''),
                  focus: Array.isArray(item.focus) ? item.focus.slice(0, 4) : [],
                }))
              : null,
            sourceHealth: digest.sourceHealth || null,
            world: digest.world || null,
          }
        : null,
      nextRun: nextRunAt(now, live),
    };
  }

  async function runNow(reason = 'manual', opts = {}) {
    if (running) return { skipped: true, reason: 'already-running' };
    running = reason;
    const now = new Date();
    const today = dateKeyOf(now, live);
    const stateBefore = store.readState(dir()) || {};
    try {
      if (!opts.force) {
        const existing = store.readDigest(dir(), today);
        if (stateBefore.lastRunDate === today && existing) {
          return { skipped: true, reason: 'already-delivered-today', date: today, digest: existing };
        }
      }

      const sourceResults = await fetchAllSources(live, { forceFresh: !!opts.force });

      if (zhihuSecretOf(live)) {
        try {
          const zh = await fetchZhihuSearch(live, today);
          if (zh.ok) {
            sourceResults.push({
              id: 'zhihu_search',
              name: '知乎搜索',
              ok: true,
              items: zh.items || [],
              news: [],
              note: zh.note,
            });
          } else if (!zh.skipped) {
            sourceResults.push({
              id: 'zhihu_search',
              name: '知乎搜索',
              ok: false,
              error: zh.error || '请求失败',
              items: [],
              news: [],
            });
          }
        } catch (e) {
          sourceResults.push({
            id: 'zhihu_search',
            name: '知乎搜索',
            ok: false,
            error: String(e && e.message ? e.message : e).slice(0, 200),
            items: [],
            news: [],
          });
        }
      }

      const digest = buildDigest({ cfg: live, date: today, generatedAt: now, sourceResults });

      // World news agencies (independent of the Chinese hot lists). Failures never
      // abort the whole digest — a partial world board is better than none.
      if (live.worldEnabled) {
        try {
          const worldResults = await fetchWorldFeeds(live, {
            maxAgeHours: live.worldMaxAgeHours,
            perFeed: live.worldPerFeed,
          });
          // Only the head of the pool can win a slot in the fused list, and keyless
          // translation is quota-bound: translate a bounded pool instead of everything.
          const worldPool = Math.max(8, Math.round(live.itemCount / 2));
          let worldItems = mergeWorld(worldResults, worldPool);
          const health = worldResults.map((r) => ({
            id: r.id, name: r.name, ok: !!r.ok,
            stale: !!r.stale, error: r.error || undefined,
            count: Array.isArray(r.items) ? r.items.length : 0,
          }));
          let translationNote = '';
          if (worldItems.length && live.worldTranslation) {
            try {
              const zhCache = store.readCache(dir(), 'world-zh') || {};
              const translator = translatorOf();
              if (!translator) log('world translation: no host translator, using keyless route');
              // The keyless service is a shared public endpoint: keep a daily character
              // budget so an impatient refresh loop cannot burn the whole quota by noon.
              const quota = zhCache.__quota__ && typeof zhCache.__quota__ === 'object'
                ? zhCache.__quota__
                : { day: '', chars: 0 };
              if (quota.day !== today) {
                quota.day = today;
                quota.chars = 0;
              }
                const budget = Math.max(0, KEYLESS_DAILY_CHARS - Number(quota.chars || 0));
                const runBudget = Math.min(budget, KEYLESS_RUN_CHARS);
              if (translator && budget <= 0) {
                // Host translator is unaffected by the keyless quota.
              } else if (budget > 0) {
                const before = worldItems.slice();
                worldItems = await translateWorld(worldItems, translator, {
                  targetLanguage: 'zh',
                  known: zhCache,
                  maxChars: translator ? Infinity : runBudget,
                });
                if (!translator) {
                  let used = 0;
                  worldItems.forEach((item, index) => {
                    if (item.translationVia === 'mymemory') used += String(before[index]?.title || '').length;
                  });
                  quota.chars = Number(quota.chars || 0) + used;
                }
              }
              zhCache.__quota__ = quota;
              try {
                store.writeCache(dir(), 'world-zh', zhCache);
              } catch (e) {
                log(`world translation cache not saved: ${e && e.message ? e.message : e}`);
              }
              const viaHost = worldItems.some((i) => i.translationVia === 'host');
              const viaFree = worldItems.some((i) => i.translationVia === 'mymemory' || i.translationVia === 'cache');
              const translatedAny = worldItems.some((i) => i.translated);
              if (!translatedAny) translationNote = budget <= 0 && !translator ? 'quota-guard' : 'translate-failed';
              else if (!viaHost && viaFree) translationNote = 'keyless-route';
            } catch (e) {
              log(`world translation skipped: ${e && e.message ? e.message : e}`);
              worldItems = worldItems.map((item) => ({ ...item, translated: false }));
              translationNote = 'translate-failed';
            }
          }
          if (translationNote) digest.world = { translationNote };
          digest.world = {
            ...(digest.world || {}),
            items: worldItems.map((item) => ({
              title: item.title,
              titleZh: item.titleZh || '',
              translated: !!item.translated,
              url: item.url,
              source: item.source,
              lang: item.lang || 'en',
              publishedAt: item.publishedAt || '',
            })),
            health,
            translated: !!live.worldTranslation && worldItems.some((i) => i.translated),
          };
        } catch (e) {
          log(`world news fetch failed: ${e && e.message ? e.message : e}`);
          digest.world = { items: [], health: [], translated: false, error: String(e?.message || e).slice(0, 200) };
        }
      }

      // One fused feed: Chinese hot lists + world agencies + the daily brief, ranked by
      // focus topics, heat and freshness. The panel and every delivery target read this.
      const worldHealth = digest.world && Array.isArray(digest.world.health) ? digest.world.health : [];
      const fused = fuseItems({
        cnItems: digest.items,
        worldItems: digest.world && Array.isArray(digest.world.items) ? digest.world.items : [],
        news: digest.news,
        limit: live.itemCount,
        focusTopics: live.focusTopics,
        now: now.getTime(),
      });
      digest.fused = fused;
      digest.markdown = renderFusedDigest({
        cfg: live,
        date: today,
        generatedAt: now,
        items: fused,
        sourceHealth: [
          ...(digest.sourceHealth || []),
          ...worldHealth.map((h) => ({
            name: h.name,
            ok: !!h.ok,
            stale: !!h.stale,
            error: h.error,
          })),
        ],
      });

      store.writeDigest(dir(), digest);

      let delivery = null;
      // Silent runs (panel open / auto refresh) must never push to the user's phone.
      if (live.targets.length && !opts.silent) {
        try {
          delivery = await deliverAll(live.targets, digest);
        } catch (e) {
          delivery = { ok: false, okCount: 0, total: live.targets.length, results: [], error: String(e?.message || e) };
        }
      }

      store.writeState(dir(), {
        version: 1,
        lastRunDate: today,
        lastAttemptDate: today,
        lastRunAt: now.toISOString(),
        lastStatus: 'ok',
        lastError: null,
        sourceHealth: digest.sourceHealth,
        delivery: delivery || (stateBefore && stateBefore.delivery) || null,
      });
      log(`(${reason}) digest ${today}: ${digest.items.length} hot items, ${digest.news.length} brief news`);
      return { ok: true, date: today, digest, delivery };
    } catch (e) {
      const message = String(e && e.message ? e.message : e).slice(0, 500);
      try {
        store.writeState(dir(), {
          ...stateBefore,
          lastAttemptDate: today,
          lastStatus: 'failed',
          lastError: message,
        });
      } catch { /* ignore */ }
      log(`(${reason}) failed: ${message}`);
      return { ok: false, error: message };
    } finally {
      running = null;
    }
  }

  async function redeliver() {
    const today = dateKeyOf(new Date(), live);
    const digest = store.readDigest(dir(), today);
    if (!digest) return { error: '今天还没有速报，请先生成。' };
    if (!live.targets.length) return { error: '未配置投递渠道。' };
    const delivery = await deliverAll(live.targets, digest);
    try {
      const st = store.readState(dir()) || {};
      store.writeState(dir(), { ...st, delivery });
    } catch { /* ignore */ }
    return { ok: !!delivery.ok, delivery, date: today };
  }

  async function updateConfig(patch) {
    const nextPatch = {};
    for (const key of PERSIST_KEYS) {
      if (!(key in patch)) continue;
      let value = patch[key];
      if (key === 'zhihuSecret') {
        if (value === '' || value === '•••') continue; // keep existing unless a new value is typed
        value = String(value);
      }
      nextPatch[key] = value;
    }
    if (patch.clearZhihuSecret === true) nextPatch.zhihuSecret = '';
    let merged = normalizeConfig({ ...live, ...nextPatch });
    if (merged.stateDir !== live.stateDir) fs.mkdirSync(stateDirOf(merged), { recursive: true });
    // Persist ONLY the keys this save actually changed, preserving hand-added keys.
    // Untouched defaults must not shadow later edits to the bundle config.
    let persist = {};
    try {
      const previous = store.loadPanelConfig(dir());
      if (previous && typeof previous === 'object' && !Array.isArray(previous)) persist = { ...previous };
    } catch { /* ignore */ }
    for (const key of PERSIST_KEYS) {
      if (key in nextPatch) persist[key] = merged[key];
    }
    store.savePanelConfig(stateDirOf(merged), persist);
    live = merged;
    fs.mkdirSync(dir(), { recursive: true });
    return maskConfig(live);
  }

  /** Drop archived digests (optionally keeping the one for `keepDate`). */
  async function purgeHistory(opts = {}) {
    const keep = opts.keepToday === false ? null : dateKeyOf(new Date(), live);
    const dirPath = dir();
    const removed = [];
    try {
      for (const date of store.listDigestDates(dirPath)) {
        if (keep && date === keep) continue;
        for (const ext of ['json', 'md']) {
          const file = path.join(dirPath, 'digests', `${date}.${ext}`);
          try {
            fs.rmSync(file, { force: true });
          } catch { /* ignore */ }
        }
        removed.push(date);
      }
      // Without an archived digest the next tick must be allowed to regenerate it.
      const st = store.readState(dirPath) || {};
      if (!keep || !store.readDigest(dirPath, keep)) {
        store.writeState(dirPath, { ...st, lastRunDate: null, lastAttemptDate: null, lastStatus: null, lastError: null });
      }
    } catch (e) {
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
    return { ok: true, removed, kept: keep, dates: store.listDigestDates(dir()) };
  }

  async function tick(reason) {
    if (!live.enabled) return;
    const now = new Date();
    const today = dateKeyOf(now, live);
    const st = store.readState(dir()) || {};
    if (st.lastRunDate === today) return;
    if (st.lastAttemptDate === today && st.lastStatus === 'failed') return;
    if (minutesOfDay(now, live) < parseHHMM(live.time).minutesOfDay) return;
    await runNow(reason);
  }

  // In-host timer: checks every 20s and catches up after sleep/restart on the same day.
  try {
    const timer = setInterval(() => {
      tick('schedule').catch((e) => log('tick failed:', e && e.message));
    }, 20000);
    if (typeof timer.unref === 'function') timer.unref();
    ctx.effect(() => () => clearInterval(timer));
    ctx.effect(() => {
      const boot = setTimeout(() => {
        tick('catchup').catch((e) => log('catchup failed:', e && e.message));
      }, 15000);
      if (typeof boot.unref === 'function') boot.unref();
      return () => clearTimeout(boot);
    });
  } catch (e) {
    log('timer registration failed:', e && e.message);
  }

  try {
    const dispose = registerApi(ctx, {
      getStatusPayload,
      runNow,
      redeliver,
      updateConfig,
      purgeHistory,
    });
    if (typeof dispose === 'function') ctx.effect(() => dispose);
  } catch (e) {
    log('api registration failed:', e && e.message);
  }

  try {
    const definition = toolDefinition({
      getLive,
      runNow,
      redeliver,
      getStatusPayload,
    });
    const toolDisposers = new Map();
    ctx.effect(() => () => {
      for (const dispose of toolDisposers.values()) {
        try { dispose(); } catch { /* ignore */ }
      }
      toolDisposers.clear();
    });
    ctx.on('agent/created', ({ agent }) => {
      try {
        if (!live.agentTool) return;
        if (!agent || !agent.ctx || !agent.ctx.tools || !agent.ctx.tools.register) return;
        const unregister = agent.ctx.tools.register(definition);
        let dispose = unregister;
        if (typeof agent.ctx.effect === 'function') {
          const effectDispose = agent.ctx.effect(() => unregister);
          if (typeof effectDispose === 'function') dispose = effectDispose;
        }
        if (typeof dispose === 'function') toolDisposers.set(agent, dispose);
      } catch (e) {
        log('agent tool registration skipped:', e && e.message);
      }
    });
  } catch (e) {
    log('agent tool unavailable:', e && e.message);
  }

  log(`loaded: time=${live.time} zone=${live.timezone || 'local'} state=${dir()} targets=${live.targets.length}`);
}
