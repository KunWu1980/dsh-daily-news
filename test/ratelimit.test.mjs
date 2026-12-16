/** Learned request pacing: gap growth on refusals, recovery on success, cooldown maths. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cooldownLeftMs, describeLimiter, emptyLimiter, hostOf, markRequest, noteFailure,
  noteSuccess, waitMs,
} from '../lib/ratelimit.js';

test('hostOf reads the host, and survives junk', () => {
  assert.equal(hostOf('https://60s-api.viki.moe/v2/zhihu'), '60s-api.viki.moe');
  assert.equal(hostOf('not a url'), 'not a url');
  assert.equal(hostOf(''), '');
});

test('a 429 grows the gap and parks the host', () => {
  const now = 1_000_000;
  const state = emptyLimiter();
  const key = '60s-api.example';
  markRequest(state, key, now);
  const entry = noteFailure(state, key, { status: 429, retryAfterMs: 0, baseGapMs: 3000, now });
  assert.equal(entry.gapMs, 5400, 'gap must grow 1.8x from the configured floor');
  assert.ok(cooldownLeftMs(state, key, now) > 0, 'host is parked');
  assert.match(describeLimiter(state, key, now), /限流冷却/);

  // Still inside the cooldown: the next call must wait, not fire.
  assert.ok(waitMs(state, key, 3000, now + 1000) > 0);

  // After the cooldown, the learned gap still enforces spacing between requests.
  const later = now + 10 * 60 * 1000;
  assert.equal(cooldownLeftMs(state, key, later), 0);
  assert.equal(waitMs(state, key, 3000, later), 0, 'no request pending, nothing to wait for');
  markRequest(state, key, later);
  assert.ok(waitMs(state, key, 3000, later + 500) > 4000, 'spacing follows the learned gap');
});

test('success walks the gap back toward the configured floor', () => {
  const state = emptyLimiter();
  const key = 'a.example';
  noteFailure(state, key, { status: 429, baseGapMs: 1000, now: 0 });
  // Clear the park so the success path is what is being measured.
  state.hosts[key].nextAt = 0;
  const before = state.hosts[key].gapMs;
  const entry = noteSuccess(state, key, 1000, 5000);
  assert.ok(entry.gapMs < before, `${entry.gapMs} should be below ${before}`);
  assert.equal(entry.strikes, 0, 'a success clears the refusal counter');
  for (let i = 0; i < 30; i++) noteSuccess(state, key, 1000, 5000 + i * 1000);
  assert.equal(state.hosts[key].gapMs, 1000, 'gap never falls below the configured floor');
});

test('Retry-After wins when it is longer than our own backoff', () => {
  const state = emptyLimiter();
  const key = 'b.example';
  noteFailure(state, key, { status: 429, retryAfterMs: 120_000, baseGapMs: 250, now: 0 });
  assert.equal(cooldownLeftMs(state, key, 0), 120_000);
});

test('timeouts pause briefly without inflating the permanent gap', () => {
  const state = emptyLimiter();
  const key = 'c.example';
  const entry = noteFailure(state, key, { status: 0, baseGapMs: 2000, now: 0 });
  assert.equal(entry.gapMs, 0, 'network errors are not a rate-limit signal');
  assert.ok(cooldownLeftMs(state, key, 0) >= 5000);
});
