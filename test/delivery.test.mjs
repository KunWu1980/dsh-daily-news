/** Host-side delivery idempotency: same operation id never sends twice; concurrent calls join. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { apply } from '../index.js';
import { writeDigest } from '../lib/state.js';

function jsonResponse(value, status = 200) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Map(),
    text: async () => text,
  };
}

function fakeRequest(method, url, body) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = body
    ? { 'content-type': 'application/json', host: '127.0.0.1:59885' }
    : { host: '127.0.0.1:59885' };
  req.destroy = () => {};
  process.nextTick(() => {
    if (body) req.emit('data', Buffer.from(JSON.stringify(body)));
    req.emit('end');
  });
  return req;
}

function fakeResponse() {
  return {
    headersSent: false,
    statusCode: 0,
    body: '',
    writeHead(code) { this.statusCode = code; this.headersSent = true; },
    end(chunk) { this.body = String(chunk || ''); },
  };
}

async function callRoute(handler, method, url, body) {
  const req = fakeRequest(method, url, body);
  const res = fakeResponse();
  await handler(req, res);
  return { status: res.statusCode, json: JSON.parse(res.body) };
}

function deferred() {
  let resolve;
  const promise = new Promise((res) => { resolve = res; });
  return { promise, resolve };
}

function makeHost() {
  const effects = [];
  const routes = [];
  const hostCtx = {
    effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
    webServer: { register(route) { routes.push(route); return () => {}; } },
  };
  const ctx = {
    effect: hostCtx.effect,
    on() { return () => {}; },
    inject(_deps, cb) { return cb(hostCtx); },
    get() { return undefined; },
    logger() { return { info() {} }; },
  };
  return {
    ctx,
    routes,
    effects,
    dispose() {
      for (const dispose of effects) {
        try { dispose(); } catch { /* ignore */ }
      }
    },
  };
}

function applyDeliveryHost(host, dir, targets) {
  apply(host.ctx, {
    stateDir: dir,
    sources: ['60s'],
    timezone: 'UTC+8',
    itemCount: 10,
    newsCount: 5,
    cacheMinutes: 0,
    requestGapMs: 0,
    worldEnabled: false,
    targets,
  });
  assert.equal(host.routes.length, 1);
  return host.routes[0].handler;
}

test('delivery: one id at a time, replay by operation id, no duplicate outbound POST', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-delivery-'));
  const originalFetch = globalThis.fetch;
  const webhookCalls = [];
  let gate = null;
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.includes('/v2/60s')) return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['要闻一', '要闻二'] } });
    if (u.includes('hook.example')) {
      webhookCalls.push({ url: u, method: options && options.method });
      if (gate) await gate.promise;
      return jsonResponse({ ok: true });
    }
    throw new Error('unexpected fetch ' + u);
  };

  const effects = [];
  const routes = [];
  const hostCtx = {
    effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
    webServer: { register(route) { routes.push(route); return () => {}; } },
  };
  const ctx = {
    effect: hostCtx.effect,
    on() { return () => {}; },
    inject(_deps, cb) { return cb(hostCtx); },
    get() { return undefined; },
    logger() { return { info() {} }; },
  };

  try {
    apply(ctx, {
      stateDir: dir,
      sources: ['60s'],
      timezone: 'UTC+8',
      itemCount: 10,
      newsCount: 5,
      cacheMinutes: 0,
      requestGapMs: 0,
      worldEnabled: false,
      targets: [{ type: 'webhook', url: 'https://hook.example/callback' }],
    });
    assert.equal(routes.length, 1);
    const handler = routes[0].handler;

    const ran = await callRoute(handler, 'POST', '/daily-news/api/run', { force: true });
    assert.equal(ran.status, 200);
    assert.equal(ran.json.ok, true);
    assert.ok(ran.json.status.digest, 'digest exists before delivery');

    gate = (() => {
      let resolve;
      const promise = new Promise((res) => { resolve = res; });
      return { promise, resolve };
    })();

    const opA = 'delivery-op-0000000A';
    const opB = 'delivery-op-0000000B';
    const first = callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: opA });
    // Let the first request reach the mocked webhook and block there.
    for (let i = 0; i < 20 && webhookCalls.length === 0; i++) await new Promise((r) => setImmediate(r));
    assert.equal(webhookCalls.length, 1, 'first delivery starts one outbound POST');
    const sameId = callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: opA });
    const otherId = callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: opB });
    await new Promise((r) => setImmediate(r));
    assert.equal(webhookCalls.length, 1, 'replay and concurrent caller join the in-flight delivery');

    gate.resolve();
    const [r1, r2, r3] = await Promise.all([first, sameId, otherId]);
    assert.equal(webhookCalls.length, 1, 'still only one outbound POST after all resolve');
    for (const r of [r1, r2, r3]) {
      assert.equal(r.status, 200);
      assert.equal(r.json.ok, true);
      assert.equal(r.json.result.delivery.okCount, 1);
      assert.equal(r.json.result.delivery.total, 1);
    }
    assert.equal(r1.json.result.operationId, opA);
    assert.equal(r2.json.result.operationId, opA);
    assert.equal(r3.json.result.operationId, opB, 'a joined caller gets its own operation id back');

    const replay = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: opA });
    assert.equal(replay.status, 200);
    assert.equal(replay.json.ok, true);
    assert.equal(webhookCalls.length, 1, 'a completed operation id replays the stored result');
    assert.equal(replay.json.result.delivery.okCount, 1);

    const status = await callRoute(handler, 'GET', '/daily-news/api/status');
    assert.ok(Array.isArray(status.json.state.deliveryOpIds));
    assert.ok(status.json.state.deliveryOpIds.includes(opA));
    assert.ok(status.json.state.deliveryOpIds.includes(opB), 'joined op id is also recorded for verification');
    assert.equal(status.json.state.delivery.ok, true);
    assert.equal(status.json.state.delivery.okCount, 1);

    // A fresh apply() on the same state dir (plugin restart) still replays the completed op.
    const routes2 = [];
    const effects2 = [];
    const hostCtx2 = {
      effect(fn) { const d = fn(); if (typeof d === 'function') effects2.push(d); return d; },
      webServer: { register(route) { routes2.push(route); return () => {}; } },
    };
    const ctx2 = {
      effect: hostCtx2.effect,
      on() { return () => {}; },
      inject(_deps, cb) { return cb(hostCtx2); },
      get() { return undefined; },
      logger() { return { info() {} }; },
    };
    try {
      apply(ctx2, {
        stateDir: dir,
        sources: ['60s'],
        timezone: 'UTC+8',
        itemCount: 10,
        newsCount: 5,
        cacheMinutes: 0,
        requestGapMs: 0,
        worldEnabled: false,
        targets: [{ type: 'webhook', url: 'https://hook.example/callback' }],
      });
      const afterRestart = await callRoute(routes2[0].handler, 'POST', '/daily-news/api/deliver', { operationId: opA });
      assert.equal(afterRestart.status, 200);
      assert.equal(afterRestart.json.ok, true);
      assert.equal(webhookCalls.length, 1, 'a completed operation id replays from state after a restart');
    } finally {
      for (const dispose of effects2) {
        try { dispose(); } catch { /* ignore */ }
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const dispose of effects) {
      try { dispose(); } catch { /* ignore */ }
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('delivery: a partial attempt retries only the failed target with the same operation id (even after restart)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-partial-'));
  const originalFetch = globalThis.fetch;
  const calls = { a: 0, b: 0 };
  let failB = true;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('/v2/60s')) return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['要闻一'] } });
    if (u.includes('a.example')) { calls.a += 1; return jsonResponse({ ok: true }); }
    if (u.includes('b.example')) {
      calls.b += 1;
      if (failB) throw new Error('B is down');
      return jsonResponse({ ok: true });
    }
    throw new Error('unexpected fetch ' + u);
  };
  const targets = [
    { type: 'webhook', url: 'https://a.example/hook' },
    { type: 'webhook', url: 'https://b.example/hook' },
  ];
  const host = makeHost();
  try {
    const handler = applyDeliveryHost(host, dir, targets);
    const ran = await callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: true });
    assert.equal(ran.json.ok, true);

    const op = 'partial-op-0000001';
    const first = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op });
    assert.equal(first.status, 200);
    assert.equal(first.json.ok, true, 'one successful target makes the response ok');
    assert.equal(first.json.result.delivery.okCount, 1);
    assert.equal(first.json.result.delivery.total, 2);
    assert.deepEqual(first.json.result.delivery.results.map((r) => r.ok), [true, false]);
    assert.deepEqual(calls, { a: 1, b: 1 });
    assert.equal(first.json.result.operationId, op);

    // Restart: the ledger is on disk. The same operation id skips A and retries B only.
    const host2 = makeHost();
    try {
      const handler2 = applyDeliveryHost(host2, dir, targets);
      failB = false;
      const second = await callRoute(handler2, 'POST', '/daily-news/api/deliver', { operationId: op });
      assert.equal(second.json.ok, true);
      assert.equal(second.json.result.delivery.okCount, 2);
      assert.equal(second.json.result.delivery.total, 2);
      assert.deepEqual(second.json.result.delivery.results.map((r) => r.ok), [true, true]);
      assert.deepEqual(calls, { a: 1, b: 2 }, 'the already-successful target A must not be sent again');
      assert.equal(second.json.result.operationId, op);
      const status = await callRoute(handler2, 'GET', '/daily-news/api/status');
      assert.equal(status.json.state.delivery.okCount, 2);
      assert.ok(status.json.state.deliveryOpIds.includes(op));
    } finally {
      host2.dispose();
    }

    // Once completed, the same id replays without any outbound call.
    const replay = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op });
    assert.equal(replay.json.ok, true);
    assert.equal(replay.json.result.delivery.okCount, 2);
    assert.deepEqual(calls, { a: 1, b: 2 });
  } finally {
    globalThis.fetch = originalFetch;
    host.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('delivery: a slow /run finishing after a fast redeliver keeps the id but does not replay it for a changed digest', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-slowrun-'));
  const originalFetch = globalThis.fetch;
  let sixtyCalls = 0;
  let slow = null;
  let webhookCalls = 0;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('/v2/60s')) {
      sixtyCalls += 1;
      if (sixtyCalls === 1) return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['第一版要闻'] } });
      return slow.promise;
    }
    if (u.includes('hook.example')) { webhookCalls += 1; return jsonResponse({ ok: true }); }
    throw new Error('unexpected fetch ' + u);
  };
  const host = makeHost();
  try {
    const handler = applyDeliveryHost(host, dir, [{ type: 'webhook', url: 'https://hook.example/cb' }]);
    const seed = await callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: true });
    assert.equal(seed.json.ok, true);

    slow = deferred();
    const runPromise = callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: false });
    for (let i = 0; i < 20 && sixtyCalls < 2; i++) await new Promise((r) => setImmediate(r));
    assert.equal(sixtyCalls, 2, 'the manual run is waiting on its slow source');

    // Fast redeliver of the digest that exists right now, while the run is still generating.
    const fast = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: 'fast-op-0000001' });
    assert.equal(fast.json.ok, true);
    assert.equal(webhookCalls, 1);
    const mid = await callRoute(handler, 'GET', '/daily-news/api/status');
    assert.ok(mid.json.state.deliveryOpIds.includes('fast-op-0000001'));

    slow.resolve(jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['第二版要闻'] } }));
    const finished = await runPromise;
    assert.equal(finished.json.ok, true);
    assert.equal(webhookCalls, 2, 'the manual run delivers its newly generated digest');

    const status = await callRoute(handler, 'GET', '/daily-news/api/status');
    assert.ok(status.json.state.deliveryOpIds.includes('fast-op-0000001'),
      'the run write merged the delivery written by the fast redeliver instead of restoring stateBefore');
    assert.equal(status.json.state.deliveryOpIds.length, 2);
    assert.equal(status.json.state.delivery.okCount, 1);

    const replay = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: 'fast-op-0000001' });
    assert.equal(replay.json.ok, false);
    assert.ok(replay.json.error.includes('其他日期或其他速报'),
      'a completed id belongs to the old digest and must not replay against the newly generated one');
    assert.equal(webhookCalls, 2, 'refusing the stale id sends nothing');
  } finally {
    globalThis.fetch = originalFetch;
    host.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('delivery: a manual run and a concurrent redeliver share one in-flight delivery and each gets its own id', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-joinrun-'));
  const originalFetch = globalThis.fetch;
  let webhookCalls = 0;
  let gate = deferred();
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('/v2/60s')) return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['要闻一'] } });
    if (u.includes('hook.example')) {
      webhookCalls += 1;
      await gate.promise;
      return jsonResponse({ ok: true });
    }
    throw new Error('unexpected fetch ' + u);
  };
  const host = makeHost();
  try {
    const handler = applyDeliveryHost(host, dir, [{ type: 'webhook', url: 'https://hook.example/cb' }]);
    const seed = await callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: true });
    assert.equal(seed.json.ok, true);

    const runPromise = callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: false });
    for (let i = 0; i < 20 && webhookCalls === 0; i++) await new Promise((r) => setImmediate(r));
    assert.equal(webhookCalls, 1, 'the manual run reached its delivery and is blocked at the webhook');

    const joined = callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: 'joined-op-000000B' });
    await new Promise((r) => setImmediate(r));
    assert.equal(webhookCalls, 1, 'the redeliver joins the in-flight delivery instead of sending again');
    gate.resolve();
    const [runRes, joinRes] = await Promise.all([runPromise, joined]);
    assert.equal(webhookCalls, 1);
    assert.equal(runRes.json.ok, true);
    assert.equal(joinRes.json.ok, true);
    assert.equal(joinRes.json.result.operationId, 'joined-op-000000B');
    assert.equal(joinRes.json.result.delivery.okCount, 1);
    const status = await callRoute(handler, 'GET', '/daily-news/api/status');
    assert.ok(status.json.state.deliveryOpIds.includes('joined-op-000000B'));
    assert.ok(status.json.state.deliveryOpIds.length >= 2, 'both the run id and the joined id were recorded');
  } finally {
    globalThis.fetch = originalFetch;
    host.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('delivery: redeliver honours the requested archive date and never reuses an id across digests', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-archdate-'));
  const originalFetch = globalThis.fetch;
  const posts = [];
  globalThis.fetch = async (url, options) => {
    const u = String(url);
    if (u.includes('/v2/60s')) return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['今日要闻'] } });
    if (u.includes('hook.example')) {
      posts.push(JSON.parse(options && options.body));
      return jsonResponse({ ok: true });
    }
    throw new Error('unexpected fetch ' + u);
  };
  const host = makeHost();
  try {
    const handler = applyDeliveryHost(host, dir, [{ type: 'webhook', url: 'https://hook.example/cb' }]);
    const ran = await callRoute(handler, 'POST', '/daily-news/api/run', { force: true, silent: true });
    assert.equal(ran.json.ok, true);
    const today = ran.json.result.date;
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(today));

    // An archived digest on another day, with a body marker the today digest lacks.
    writeDigest(dir, {
      date: '2026-12-22',
      generatedAt: '2026-12-22T08:00:00.000Z',
      title: '速报 2026-12-22',
      markdown: '# 历史存档\n\n- 历史要闻',
      news: ['历史要闻'],
      items: [],
      fused: null,
      sourceHealth: [],
    });

    const op = 'archive-op-0000001';
    const first = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op, date: '2026-12-22' });
    assert.equal(first.json.ok, true);
    assert.equal(first.json.result.date, '2026-12-22', 'the archive digest is delivered, not today');
    assert.equal(posts.length, 1);
    assert.equal(posts[0].date, '2026-12-22');
    assert.ok(posts[0].markdown.includes('历史要闻'));

    // Same id + same date replays the stored result without sending again.
    const replay = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op, date: '2026-12-22' });
    assert.equal(replay.json.ok, true);
    assert.equal(posts.length, 1);

    // The same id aimed at a different digest must not run under that id (and must not
    // overwrite the archive record): the panel reuses ids only within one digest, and a
    // foreign caller gets a clear refusal instead of a duplicate send.
    const foreign = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op });
    assert.equal(foreign.json.ok, false);
    assert.ok(foreign.json.error.includes('其他日期'));
    assert.equal(posts.length, 1, 'no outbound send happened under a foreign id');

    // A fresh id still delivers today's digest.
    const fresh = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: 'today-op-0000001' });
    assert.equal(fresh.json.ok, true);
    assert.equal(fresh.json.result.date, today);
    assert.equal(posts.length, 2);
    assert.equal(posts[1].date, today);

    // The archive replay survives the second delivery being recorded.
    const replay2 = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: op, date: '2026-12-22' });
    assert.equal(replay2.json.ok, true);
    assert.equal(posts.length, 2);

    // A missing archive date is a clear refusal with no outbound call.
    const missing = await callRoute(handler, 'POST', '/daily-news/api/deliver', { operationId: 'missing-op-000001', date: '2026-12-01' });
    assert.equal(missing.json.ok, false);
    assert.ok(missing.json.error.includes('2026-12-01'));
    assert.equal(posts.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
    host.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
