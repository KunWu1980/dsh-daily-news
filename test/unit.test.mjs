import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {
  normalizeConfig,
  dateKeyOf,
  clockOf,
  minutesOfDay,
  parseHHMM,
  nextRunAt,
  stateDirOf,
} from '../lib/config.js';
import {
  buildDigest,
  mergeItems,
  titleSimilarity,
  normalizeTitle,
} from '../lib/sources.js';
import { zhihuSecretOf } from '../lib/zhihu.js';
import { deliverTarget } from '../lib/deliver.js';
import * as store from '../lib/state.js';

test('normalizeConfig: defaults and sanitization', () => {
  const c = normalizeConfig({});
  assert.equal(c.enabled, true);
  assert.equal(c.time, '08:00');
  assert.equal(c.itemCount, 20);
  assert.equal(c.newsCount, 8);
  assert.deepEqual(c.sources, ['60s', 'zhihu', 'baidu', 'weibo']);
  assert.equal(c.baseUrl, 'https://60s-api.viki.moe');
  assert.equal(c.agentTool, true);

  const bad = normalizeConfig({
    time: '99:99',
    timezone: 'Mars+9',
    itemCount: 999,
    newsCount: -5,
    sources: ['weibo', 'bogus', 'weibo'],
    targets: [{ type: 'webhook', url: ' http://x ' }, { type: 'bogus' }, null],
    zhihuQueries: [' 今日热点 ', '', 'q2'],
  });
  assert.equal(bad.time, '08:00');
  assert.equal(bad.timezone, '');
  assert.equal(bad.itemCount, 30);
  assert.equal(bad.newsCount, 0);
  assert.deepEqual(bad.sources, ['weibo']);
  assert.equal(bad.targets.length, 1);
  assert.equal(bad.targets[0].url, 'http://x');
  assert.deepEqual(bad.zhihuQueries, ['今日热点', 'q2']);
});

test('stateDirOf respects DSH_HOME and explicit stateDir', () => {
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = path.join(os.tmpdir(), 'dsh-home-test');
  try {
    assert.equal(stateDirOf({ stateDir: '' }), path.join(process.env.DSH_HOME, 'daily-news'));
    assert.equal(stateDirOf({ stateDir: 'D:/custom' }), 'D:/custom');
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
  }
});

test('timezone helpers: UTC+8 and UTC-5 boundaries', () => {
  const cfg8 = normalizeConfig({ timezone: 'UTC+8' });
  const cfgMinus5 = normalizeConfig({ timezone: 'UTC-5' });
  const t = new Date('2026-12-15T00:30:00Z'); // 08:30 UTC+8, 19:30 (Dec 14) UTC-5
  assert.equal(dateKeyOf(t, cfg8), '2026-12-15');
  assert.equal(clockOf(t, cfg8).label, '08:30');
  assert.equal(dateKeyOf(t, cfgMinus5), '2026-12-14');
  assert.equal(clockOf(t, cfgMinus5).label, '19:30');
  assert.equal(parseHHMM('08:00').minutesOfDay, 480);
  assert.equal(minutesOfDay(t, cfg8), 510);

  const next = nextRunAt(new Date('2026-12-14T23:00:00Z'), cfg8); // 07:00 UTC+8
  assert.equal(next, '2026-12-15T00:00:00.000Z');
  const nextAfter = nextRunAt(new Date('2026-12-15T01:00:00Z'), cfg8); // 09:00 UTC+8
  assert.equal(nextAfter, '2026-12-16T00:00:00.000Z');
});

test('title similarity and cross-source dedupe', () => {
  assert.equal(normalizeTitle(' 你好，世界！ '), '你好世界');
  assert.ok(titleSimilarity('甘肃会宁发生5.8级地震', '甘肃会宁5.8级地震已致62人遇难') > 0.3);
  const results = [
    {
      id: 'zhihu', name: '知乎热榜', ok: true,
      items: [
        { title: 'G20 峰会于迈阿密举行', url: 'https://zhihu.example/1', hot: '100 万热度', desc: '' },
        { title: '完全不同的新闻标题', url: 'https://zhihu.example/2', hot: '50 万热度', desc: '' },
      ],
      news: [],
    },
    {
      id: 'baidu', name: '百度热搜', ok: true,
      items: [
        { title: 'G20峰会于迈阿密举行', url: 'https://baidu.example/1', hot: '200w', desc: '' },
        { title: '百度独有新闻', url: 'https://baidu.example/2', hot: '100w', desc: '' },
      ],
      news: [],
    },
  ];
  const merged = mergeItems(results, 10);
  assert.equal(merged.length, 3);
  assert.deepEqual(merged[0].sources, ['知乎热榜', '百度热搜']);
  assert.equal(merged[0].url, 'https://zhihu.example/1');
  assert.equal(merged[1].source, '百度热搜');
  assert.equal(merged[2].source, '知乎热榜');
});

test('buildDigest renders markdown with news, hot list, links and source health', () => {
  const cfg = normalizeConfig({ timezone: 'UTC+8', newsCount: 3, itemCount: 5 });
  const generatedAt = new Date('2026-12-15T08:00:00Z');
  const sourceResults = [
    { id: '60s', name: '每日60秒', ok: true, news: ['要闻一', '要闻二', '要闻三', '要闻四'], items: [] },
    {
      id: 'zhihu', name: '知乎热榜', ok: true,
      items: [{ title: '标题<a>&', url: 'https://zhihu.example/q', hot: '9 万热度', desc: '' }],
      news: [],
    },
    { id: 'baidu', name: '百度热搜', ok: false, error: 'HTTP 429（限流）', items: [], news: [] },
  ];
  const digest = buildDigest({ cfg, date: '2026-12-15', generatedAt, sourceResults });
  assert.match(digest.markdown, /^# 此刻热点速报 · 2026-12-15/);
  assert.match(digest.markdown, /## 今日要闻/);
  assert.match(digest.markdown, /## 全网热榜/);
  assert.match(digest.markdown, /\[标题<a>&\]\(https:\/\/zhihu\.example\/q\)/);
  assert.match(digest.markdown, /百度热搜（失败：HTTP 429（限流））/);
  assert.equal(digest.news.length, 3);
  assert.equal(digest.sourceHealth.length, 3);
  assert.equal(digest.sourceHealth[2].ok, false);
});

test('zhihuSecretOf prefers config value and falls back to env', () => {
  const previous = process.env.ZHIHU_ACCESS_SECRET;
  process.env.ZHIHU_ACCESS_SECRET = 'env-secret';
  try {
    assert.equal(zhihuSecretOf({ zhihuSecret: 'cfg-secret' }), 'cfg-secret');
    assert.equal(zhihuSecretOf({ zhihuSecret: '' }), 'env-secret');
  } finally {
    if (previous === undefined) delete process.env.ZHIHU_ACCESS_SECRET;
    else process.env.ZHIHU_ACCESS_SECRET = previous;
  }
});

test('state store roundtrip and corrupt backup', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-test-'));
  try {
    store.writeDigest(dir, {
      date: '2026-12-15',
      generatedAt: new Date().toISOString(),
      title: 't',
      markdown: '# hello',
      items: [],
      news: [],
      sourceHealth: [],
    });
    assert.deepEqual(store.listDigestDates(dir), ['2026-12-15']);
    assert.equal(store.readDigest(dir, '2026-12-15').markdown, '# hello');
    store.writeState(dir, { lastRunDate: '2026-12-15' });
    assert.equal(store.readState(dir).lastRunDate, '2026-12-15');
    store.savePanelConfig(dir, { time: '09:00' });
    fs.writeFileSync(path.join(dir, 'panel-config.json'), '{bad json');
    assert.equal(store.loadPanelConfig(dir), null);
    const backups = fs.readdirSync(dir).filter((f) => f.includes('panel-config.json.corrupt-'));
    assert.equal(backups.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('deliverTarget sends webhook JSON and reports failures', async () => {
  let received = null;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      received = { url: req.url, body: JSON.parse(body) };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  try {
    const result = await deliverTarget(
      { type: 'webhook', url: `http://127.0.0.1:${port}/hook` },
      { date: '2026-12-15', markdown: '# digest' },
    );
    assert.equal(result.ok, true);
    assert.equal(received.url, '/hook');
    assert.equal(received.body.date, '2026-12-15');
    assert.equal(received.body.markdown, '# digest');

    const failed = await deliverTarget({ type: 'webhook', url: 'http://127.0.0.1:1/nope' }, { date: 'x', markdown: '' });
    assert.equal(failed.ok, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
