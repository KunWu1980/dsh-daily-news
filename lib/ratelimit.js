/**
 * Learned request pacing.
 *
 * Public endpoints (the shared 60s instance, Google News, publisher RSS) each have their own
 * invisible quota. Instead of one fixed delay, remember per host how that host actually behaves:
 * every 429 grows the gap and parks the host, every success shrinks it back toward the baseline.
 * The record survives restarts in the plugin cache, so a limit learned today still applies tomorrow.
 */
import * as store from './state.js';

/** The longest pause between two requests we are willing to remember. */
export const MAX_GAP_MS = 120000;
/** The longest a host may be parked after repeated refusals. */
export const MAX_COOLDOWN_MS = 20 * 60 * 1000;

export function hostOf(url) {
  try {
    return new URL(String(url)).host.toLowerCase();
  } catch {
    return String(url || '').toLowerCase();
  }
}

export function emptyLimiter() {
  return { version: 1, hosts: {} };
}

export function readLimiter(dir) {
  const raw = store.readCache(dir, 'rate-limit');
  if (!raw || typeof raw !== 'object' || !raw.hosts || typeof raw.hosts !== 'object') return emptyLimiter();
  return { version: 1, hosts: raw.hosts };
}

export function writeLimiter(dir, state) {
  try {
    store.writeCache(dir, 'rate-limit', state);
  } catch {
    /* pacing is an optimization: never let a cache write break a run */
  }
}

function entryOf(state, key) {
  const host = String(key || '');
  const existing = state.hosts[host];
  if (existing && typeof existing === 'object') return existing;
  const fresh = { gapMs: 0, strikes: 0, nextAt: 0, lastAt: 0, lastStatus: 0, updatedAt: 0 };
  state.hosts[host] = fresh;
  return fresh;
}

/** Milliseconds the host stays parked after refusals. */
export function cooldownLeftMs(state, key, now = Date.now()) {
  const entry = state.hosts[key];
  if (!entry) return 0;
  return Math.max(0, Number(entry.nextAt || 0) - now);
}

/** Milliseconds to wait before the next request (gap since the last one, or the active cooldown). */
export function waitMs(state, key, baseGapMs = 0, now = Date.now()) {
  const entry = state.hosts[key];
  if (!entry) return 0;
  const gap = Math.max(Number(entry.gapMs || 0), Number(baseGapMs) || 0);
  const sinceLast = entry.lastAt ? now - Number(entry.lastAt) : Infinity;
  const gapWait = Number.isFinite(sinceLast) ? Math.max(0, gap - sinceLast) : 0;
  return Math.max(cooldownLeftMs(state, key, now), gapWait);
}

export function markRequest(state, key, now = Date.now()) {
  entryOf(state, key).lastAt = now;
}

export function noteSuccess(state, key, baseGapMs = 0, now = Date.now()) {
  const entry = entryOf(state, key);
  const gap = Math.max(Number(entry.gapMs || 0), Number(baseGapMs) || 0);
  // Walk the learned gap back down; keep the configured gap as a floor.
  entry.gapMs = Math.max(Number(baseGapMs) || 0, Math.round(gap * 0.85));
  entry.strikes = Math.max(0, Number(entry.strikes || 0) - 1);
  entry.nextAt = 0;
  entry.lastStatus = 200;
  entry.updatedAt = now;
  return entry;
}

export function noteFailure(state, key, { status = 0, retryAfterMs = 0, baseGapMs = 0, now = Date.now() } = {}) {
  const entry = entryOf(state, key);
  const strikes = Number(entry.strikes || 0) + 1;
  entry.strikes = strikes;
  const refused = status === 429 || status === 403 || status === 503;
  if (refused) {
    const previous = Math.max(Number(entry.gapMs || 0), Number(baseGapMs) || 0);
    // Grow geometrically: the host told us we are too fast, so trust it and slow down hard.
    entry.gapMs = Math.min(MAX_GAP_MS, Math.round(previous * 1.8));
    const backoff = entry.gapMs * Math.pow(2, Math.min(strikes - 1, 3));
    entry.nextAt = now + Math.min(MAX_COOLDOWN_MS, Math.max(Number(retryAfterMs) || 0, backoff));
  } else {
    // Timeouts, DNS and 5xx: pause briefly, but do not permanently slow the host down.
    entry.nextAt = now + Math.min(MAX_COOLDOWN_MS, Math.max(5000, Number(retryAfterMs) || 0));
  }
  entry.lastStatus = status;
  entry.updatedAt = now;
  return entry;
}

/** Human-readable pacing summary used in source health notes and the panel. */
export function describeLimiter(state, key, now = Date.now()) {
  const entry = state.hosts[key];
  if (!entry) return '';
  const left = cooldownLeftMs(state, key, now);
  const gap = Math.round(Number(entry.gapMs || 0) / 100) / 10;
  if (left > 0) return `限流冷却 ${Math.ceil(left / 1000)} 秒（学习间隔 ${gap} 秒）`;
  if (Number(entry.gapMs || 0) > 0) return `学习间隔 ${gap} 秒`;
  return '';
}
