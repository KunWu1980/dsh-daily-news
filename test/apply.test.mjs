/** In-process host wiring test: apply(), tool registration, digest run, API routes, config save. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { apply } from '../index.js';
import { dateKeyOf, normalizeConfig } from '../lib/config.js';

function jsonResponse(value, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Map(),
    text: async () => JSON.stringify(value),
  };
}

function installFetchMock() {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes('/v2/60s')) {
      return jsonResponse({ code: 200, data: { date: '2026-12-15', news: ['要闻一', '要闻二'] } });
    }
    if (u.includes('/v2/zhihu')) {
      return jsonResponse({
        code: 200,
        data: [{ title: '知乎热榜标题A', link: 'https://zhihu.example/a', hot_value_desc: '100 万热度' }],
      });
    }
    if (u.includes('/v2/baidu/hot')) {
      return jsonResponse({
        code: 200,
        data: [{ title: '百度热搜标题B', url: 'https://baidu.example/b', score_desc: '200w' }],
      });
    }
    if (u.includes('/v2/weibo')) {
      return jsonResponse({ code: 200, data: [{ word: '微博标题C', hot_value_desc: '50 万' }] });
    }
    if (u.includes('developer.zhihu.com/api/v1/content/zhihu_search')) {
      const now = Math.floor(Date.now() / 1000);
      return jsonResponse({
        Code: 0,
        Message: 'success',
        Data: {
          Items: [
            { Title: '知乎搜索今日标题', Url: 'https://zhihu.example/search', VoteUpCount: 12, CommentCount: 3, EditTime: now, CreateTime: now, ContentText: '摘要' },
          ],
        },
      });
    }
    throw new Error(`unexpected fetch ${u}`);
  };
  return () => { globalThis.fetch = original; };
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

test('host apply: tool, digest run, API routes, config overlay', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-apply-'));
  const restoreFetch = installFetchMock();
  const effects = [];
  const listeners = new Map();
  const routes = [];
  const hostCtx = {
    effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
    webServer: { register(route) { routes.push(route); return () => {}; } },
  };
  const ctx = {
    effect: hostCtx.effect,
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, []);
      listeners.get(event).push(fn);
      return () => {};
    },
    inject(_deps, cb) { return cb(hostCtx); },
    get() { return undefined; },
    logger() { return { info() {} }; },
  };

  try {
    apply(ctx, {
      stateDir: dir,
      sources: ['60s', 'zhihu', 'baidu', 'weibo'],
      timezone: 'UTC+8',
      itemCount: 10,
      newsCount: 5,
      cacheMinutes: 0,
      requestGapMs: 0,
      worldEnabled: false,
      targets: [{ type: 'webhook', url: 'http://secret.example/hook?token=abc' }],
    });

    assert.equal(routes.length, 1, 'API route registered');
    assert.equal(routes[0].path, '/daily-news/api');

    // Emit agent/created -> tool registers on the agent context.
    let tool = null;
    const agent = {
      ctx: {
        effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
        tools: { register(definition) { tool = definition; return () => {}; } },
      },
    };
    for (const fn of listeners.get('agent/created') || []) fn({ agent });
    assert.ok(tool, 'daily_news tool registered');
    assert.equal(tool.name, 'daily_news');

    // status action before any run
    const statusBefore = JSON.parse(await tool.execute({ action: 'status' }));
    assert.equal(statusBefore.targets, 1);
    assert.equal(statusBefore.zhihuConfigured, false);

    // run action via tool (mock fetch -> digest)
    const markdown = await tool.execute({ action: 'redo' });
    assert.match(markdown, /^# 此刻热点速报 · /);
    assert.match(markdown, /知乎热榜标题A/);
    assert.match(markdown, /百度热搜标题B/);
    assert.match(markdown, /微博标题C/);
    assert.match(markdown, /要闻一/);
    // One fused list, no separate section headings.
    assert.match(markdown, /## 今日热点/);
    assert.ok(!markdown.includes('## 国际媒体'), 'world stories must be fused into the list');

    const today = dateKeyOf(new Date(), normalizeConfig({ timezone: 'UTC+8' }));
    assert.ok(fs.existsSync(path.join(dir, 'digests', `${today}.md`)));
    const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
    assert.equal(state.lastRunDate, today);

    // GET status API
    const status = await callRoute(routes[0].handler, 'GET', '/daily-news/api/status');
    assert.equal(status.status, 200);
    assert.equal(status.json.ok, true);
    assert.equal(status.json.digest.date, today);
    assert.ok(Array.isArray(status.json.digest.fused), 'status exposes the fused feed');
    // 3 hot items + 2 brief entries: the fused list holds everything available (<= itemCount)
    assert.equal(status.json.digest.fused.length, 5);
    assert.ok(status.json.digest.fused.some((item) => item.kind === 'brief'), 'brief is fused in');
    assert.ok(status.json.config.sources.includes('zhihu'));
    assert.equal(status.json.config.zhihuSecret, '');
    assert.equal(status.json.targetsCount, 1);
    assert.equal(status.json.config.targets[0].url, undefined);
    assert.ok(!JSON.stringify(status.json).includes('secret.example'), 'status must not leak target URL');

    // POST config API: save time + secret; secret must be masked in response
    const saved = await callRoute(routes[0].handler, 'POST', '/daily-news/api/config', {
      time: '09:30',
      itemCount: 7,
      newsCount: 4,
      sources: ['60s', 'zhihu'],
      zhihuSecret: 'my-secret',
      focusTopics: 'G20，珠海航展\n俄乌冲突',
      worldSources: ['bbc', 'reuters'],
      fontSize: 16,
      fontFamily: 'serif',
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.config.time, '09:30');
    assert.equal(saved.json.config.zhihuSecret, '•••');
    assert.equal(saved.json.status.zhihuConfigured, true);
    assert.deepEqual(saved.json.config.focusTopics, ['G20', '珠海航展', '俄乌冲突']);
    assert.deepEqual(saved.json.config.worldSources, ['bbc', 'reuters']);
    assert.equal(saved.json.config.fontSize, 16);
    assert.equal(saved.json.config.fontFamily, 'serif');

    const overlay = JSON.parse(fs.readFileSync(path.join(dir, 'panel-config.json'), 'utf8'));
    assert.equal(overlay.time, '09:30');
    assert.equal(overlay.zhihuSecret, 'my-secret');
    assert.deepEqual(overlay.focusTopics, ['G20', '珠海航展', '俄乌冲突']);
    assert.equal(overlay.fontFamily, 'serif');
    assert.equal(overlay.enabled, undefined, 'untouched defaults are not persisted');

    // POST purge: keep today's digest, drop older archives
    const yesterday = (() => {
      const d = new Date(`${today}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - 1);
      return d.toISOString().slice(0, 10);
    })();
    fs.writeFileSync(path.join(dir, 'digests', `${yesterday}.json`), JSON.stringify({ date: yesterday }));
    fs.writeFileSync(path.join(dir, 'digests', `${yesterday}.md`), '# old');
    const purged = await callRoute(routes[0].handler, 'POST', '/daily-news/api/purge', { keepToday: true });
    assert.equal(purged.status, 200);
    assert.deepEqual(purged.json.result.removed, [yesterday]);
    assert.equal(fs.existsSync(path.join(dir, 'digests', `${yesterday}.md`)), false);
    assert.equal(fs.existsSync(path.join(dir, 'digests', `${today}.json`)), true, 'today is kept');

    // redo again: zhihu official search item included now
    const markdown2 = await tool.execute({ action: 'redo' });
    assert.match(markdown2, /知乎搜索今日标题/);
    assert.match(markdown2, /知乎搜索/);

    // run without force is skipped once today's digest exists
    const skipped = await tool.execute({ action: 'run' });
    assert.match(skipped, /知乎搜索今日标题/);

    // POST deliver with no targets -> error message
    const deliverRes = await callRoute(routes[0].handler, 'POST', '/daily-news/api/deliver', {});
    assert.equal(deliverRes.json.ok, false);
    assert.match(deliverRes.json.error, /未配置|投递失败/);
    assert.ok(Array.isArray(deliverRes.json.result.delivery.results));
    assert.equal(deliverRes.json.result.delivery.results[0].ok, false);

    // cross-origin POST is rejected
    const req = fakeRequest('POST', '/daily-news/api/run', {});
    req.headers.origin = 'https://evil.example';
    const res = fakeResponse();
    await routes[0].handler(req, res);
    assert.equal(res.statusCode, 403);
  } finally {
    try { restoreFetch(); } catch { /* ignore */ }
    for (const dispose of effects) {
      try { dispose(); } catch { /* ignore */ }
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
