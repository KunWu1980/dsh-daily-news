/** dsh-daily-news — scheduled Chinese hot-topic digest for DeepSeek Harness. */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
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
import { deliverTarget } from './lib/deliver.js';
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

/** Client-generated delivery operation ids are opaque; only a safe shape is accepted. */
function normalizeOperationId(value) {
  const id = typeof value === 'string' ? value.trim() : '';
  return /^[A-Za-z0-9._:-]{8,80}$/.test(id) ? id : '';
}

/** Stable identity of one delivery target without persisting its (possibly secret) URL. */
function targetFingerprint(target) {
  const t = target && typeof target === 'object' ? target : {};
  const raw = JSON.stringify([String(t.type || ''), String(t.url || ''), String(t.key || ''), String(t.server || '')]);
  try {
    return createHash('sha256').update(raw).digest('hex').slice(0, 32);
  } catch {
    return raw;
  }
}

// Keys the panel may persist as an overlay in stateDir/panel-config.json.
// Everything else (targets, baseUrl, queries, ...) stays in the user's patch config.
const PERSIST_KEYS = [
  'enabled', 'time', 'itemCount', 'newsCount', 'sources', 'zhihuSecret',
  'worldEnabled', 'worldTranslation', 'worldRssProxy', 'worldSources', 'focusTopics',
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

  // ---- Outbound delivery: one queue + a persisted per-operation ledger --------------
  // /run and /deliver share this lock so a digest is never sent twice concurrently.
  // Each operation id persists per-target results: a retry with the same id resumes only
  // the targets that have not succeeded, and a completed operation replays its result.
  let activeDelivery = null; // { date, digestKey, ids:Set<string>, promise }
  const DELIVERY_LEDGER_MAX = 12;

  function deliverySummary(results) {
    const list = Array.isArray(results) ? results.filter(Boolean) : [];
    const okCount = list.filter((r) => r && r.ok).length;
    return { ok: list.length === 0 || okCount > 0, okCount, total: list.length, results: list };
  }

  function deliveryDigestKey(digest) {
    return `${digest && digest.date || ''}|${digest && digest.generatedAt || ''}|${String(digest && digest.markdown || '').length}`;
  }

  function readDeliveryLedger() {
    try {
      const st = store.readState(dir()) || {};
      return st.deliveryOps && typeof st.deliveryOps === 'object' && !Array.isArray(st.deliveryOps)
        ? st.deliveryOps
        : {};
    } catch {
      return {};
    }
  }

  // Successes from an earlier attempt of the same operation id AND the same digest,
  // matched by target identity (not just index/type): a changed URL or a different target
  // in that slot cannot inherit a success, while a pure reorder keeps its successes.
  function priorDeliveryResults(operationId, targets, digestKey) {
    if (!operationId) return null;
    const entry = readDeliveryLedger()[operationId];
    if (!entry || entry.digestKey !== digestKey || !Array.isArray(entry.results) || !Array.isArray(entry.targets)) return null;
    const used = new Set();
    const prior = targets.map((target) => {
      const fp = targetFingerprint(target);
      for (let j = 0; j < entry.targets.length; j++) {
        if (used.has(j) || entry.targets[j] !== fp) continue;
        const r = entry.results[j];
        if (r && r.ok && r.type === target.type) { used.add(j); return r; }
      }
      return null;
    });
    return prior.some(Boolean) ? prior : null;
  }

  // Merge delivery fields into the *latest* state (another async writer may have updated
  // other fields while this delivery was in flight).
  function recordDelivery(date, digestKey, ids, results, targets) {
    const delivery = deliverySummary(results);
    const idList = Array.from(new Set(Array.from(ids || []).filter(Boolean)));
    const stamp = new Date().toISOString();
    try {
      const st = store.readState(dir()) || {};
      const ledger = { ...(st.deliveryOps && typeof st.deliveryOps === 'object' && !Array.isArray(st.deliveryOps) ? st.deliveryOps : {}) };
      const targetIds = (Array.isArray(targets) ? targets : []).map(targetFingerprint);
      for (const id of idList) {
        ledger[id] = {
          date,
          digestKey,
          targets: targetIds,
          results: delivery.results.map((r) => ({ ...r })),
          updatedAt: stamp,
        };
      }
      const keys = Object.keys(ledger);
      for (let i = 0; i < keys.length - DELIVERY_LEDGER_MAX; i++) delete ledger[keys[i]];
      const previousIds = Array.isArray(st.deliveryOpIds) ? st.deliveryOpIds : (st.deliveryOpId ? [st.deliveryOpId] : []);
      const allIds = Array.from(new Set([...previousIds, ...idList])).slice(-DELIVERY_LEDGER_MAX);
      store.writeState(dir(), {
        ...st,
        delivery,
        deliveryDate: date,
        deliveryDigestKey: digestKey,
        deliveryOpId: idList[idList.length - 1] || st.deliveryOpId || null,
        deliveryOpIds: allIds,
        deliveryAt: stamp,
        deliveryOps: ledger,
      });
    } catch { /* ignore */ }
    return delivery;
  }

  function startDelivery(digest, targets, date, operationId, initialResults) {
    const digestKey = deliveryDigestKey(digest);
    const entry = { date, digestKey, ids: new Set(operationId ? [operationId] : []), promise: null };
    const job = (async () => {
      const results = targets.map((target, i) => {
        const prior = initialResults ? initialResults[i] : null;
        return prior && prior.ok && prior.type === target.type ? prior : null;
      });
      try {
        for (let i = 0; i < targets.length; i++) {
          if (results[i]) continue; // a success from the earlier attempt is not sent again
          results[i] = await deliverTarget(targets[i], digest);
        }
      } catch (e) {
        const message = String(e && e.message ? e.message : e).slice(0, 200);
        for (let i = 0; i < targets.length; i++) {
          if (!results[i]) results[i] = { type: targets[i].type, ok: false, error: message };
        }
      }
      const delivery = recordDelivery(date, digestKey, entry.ids, results, targets);
      return { ok: !!delivery.ok, delivery, date };
    })();
    entry.promise = job;
    activeDelivery = entry;
    const clear = () => { if (activeDelivery === entry) activeDelivery = null; };
    job.then(clear, clear);
    return entry;
  }

  // Join an in-flight delivery for the same digest, otherwise wait for a different digest
  // to finish and then start / resume. The returned result always carries the caller's
  // own operation id while the ledger stores every id that joined the same attempt.
  async function deliverWithLock(digest, targets, date, operationId) {
    const opId = normalizeOperationId(operationId) || '';
    const digestKey = deliveryDigestKey(digest);
    for (let guard = 0; guard < 50; guard++) {
      if (activeDelivery && activeDelivery.date === date) {
        if (activeDelivery.digestKey === digestKey) {
          if (opId) activeDelivery.ids.add(opId);
          const joined = await activeDelivery.promise;
          return { ...joined, ...(opId ? { operationId: opId } : {}) };
        }
        await activeDelivery.promise.catch(() => {});
        continue;
      }
      const prior = priorDeliveryResults(opId, targets, digestKey);
      if (prior && prior.every((r) => r && r.ok)) {
        const delivery = deliverySummary(prior);
        return { ok: !!delivery.ok, delivery, date, ...(opId ? { operationId: opId } : {}) };
      }
      const entry = startDelivery(digest, targets, date, opId, prior);
      const result = await entry.promise;
      return { ...result, ...(opId ? { operationId: opId } : {}) };
    }
    throw new Error('delivery queue is busy');
  }

  function newRunDeliveryId() {
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return 'run-' + crypto.randomUUID();
    } catch { /* ignore */ }
    return 'run-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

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
        deliveryDate: st.deliveryDate || null,
        deliveryDigestKey: st.deliveryDigestKey || null,
        deliveryOpId: st.deliveryOpId || null,
        deliveryOpIds: Array.isArray(st.deliveryOpIds)
          ? st.deliveryOpIds.slice(-10)
          : (st.deliveryOpId ? [st.deliveryOpId] : []),
        deliveryAt: st.deliveryAt || null,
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
            viaProxy: !!r.viaProxy,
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
      // C: when the domestic 60s brief is missing and world items exist, add one
      // international brief line so the fused list never degrades to "all failed".
      const briefNews = Array.isArray(digest.news) ? digest.news : [];
      const hasWorld = digest.world && Array.isArray(digest.world.items) && digest.world.items.length > 0;
      const fusedNews = briefNews.length ? briefNews : (hasWorld ? ['国际要闻（见下方国际媒体条目）'] : []);
      const fused = fuseItems({
        cnItems: digest.items,
        worldItems: digest.world && Array.isArray(digest.world.items) ? digest.world.items : [],
        news: fusedNews,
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
            name: h.viaProxy ? `${h.name}（代理）` : h.name,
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
        const operationId = normalizeOperationId(opts && opts.operationId) || newRunDeliveryId();
        try {
          const sent = await deliverWithLock(digest, live.targets, today, operationId);
          delivery = sent.delivery;
        } catch (e) {
          delivery = { ok: false, okCount: 0, total: live.targets.length, results: [], error: String(e?.message || e) };
        }
      }

      // Re-read state right before writing. A concurrent /deliver may have written its
      // delivery result and operation ids while this run was fetching sources; spreading
      // the latest state keeps those fields instead of restoring the old stateBefore.
      let latest = stateBefore;
      try { latest = store.readState(dir()) || stateBefore; } catch { /* use stateBefore */ }
      store.writeState(dir(), {
        ...stateBefore,
        ...latest,
        version: 1,
        lastRunDate: today,
        lastAttemptDate: today,
        lastRunAt: now.toISOString(),
        lastStatus: 'ok',
        lastError: null,
        sourceHealth: digest.sourceHealth,
        delivery: delivery || latest.delivery || null,
      });
      log(`(${reason}) digest ${today}: ${digest.items.length} hot items, ${digest.news.length} brief news`);
      return { ok: true, date: today, digest, delivery };
    } catch (e) {
      const message = String(e && e.message ? e.message : e).slice(0, 500);
      try {
        let latest = stateBefore;
        try { latest = store.readState(dir()) || stateBefore; } catch { /* use stateBefore */ }
        store.writeState(dir(), {
          ...latest,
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

  async function redeliver(opts = {}) {
    const operationId = normalizeOperationId(opts && opts.operationId);
    const today = dateKeyOf(new Date(), live);
    // The panel can view and re-deliver an archived digest, so the requested date (when
    // valid) — not always today — defines which digest this operation addresses.
    const requested = /^\d{4}-\d{2}-\d{2}$/.test(String((opts && opts.date) || '')) ? String(opts.date) : today;
    const digest = store.readDigest(dir(), requested);
    if (!digest) {
      return {
        ok: false,
        error: requested === today ? '今天还没有速报，请先生成。' : `没有 ${requested} 的速报存档，无法重投。`,
        date: requested,
      };
    }
    const digestKey = deliveryDigestKey(digest);
    // A completed operation replays its stored per-target result — even if the digest's
    // targets have changed since — but only for the same digest (date + content identity),
    // never across digests.
    if (operationId) {
      const entry = readDeliveryLedger()[operationId];
      if (entry && (entry.date !== requested || entry.digestKey !== digestKey)) {
        // The id already belongs to another digest. Never overwrite that record (it is
        // the only proof of what was already sent) and never reuse it across digests.
        return {
          ok: false,
          error: '该投递编号已用于其他日期或其他速报，请改用新的投递编号。',
          date: requested,
          operationId,
        };
      }
      if (entry && Array.isArray(entry.results) && entry.results.length
        && entry.results.every((r) => r && r.ok)) {
        const delivery = deliverySummary(entry.results);
        return { ok: true, delivery, date: requested, operationId };
      }
    }
    if (!live.targets.length) return { ok: false, error: '未配置投递渠道。', date: requested };
    try {
      const sent = await deliverWithLock(digest, live.targets, requested, operationId);
      return { ok: !!sent.ok, delivery: sent.delivery, date: requested, ...(operationId ? { operationId } : {}) };
    } catch (e) {
      const error = String(e && e.message ? e.message : e);
      return {
        ok: false,
        error,
        date: requested,
        ...(operationId ? { operationId } : {}),
        delivery: { ok: false, okCount: 0, total: live.targets.length, results: [], error },
      };
    }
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
