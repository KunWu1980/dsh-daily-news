/** Live smoke: fetch real sources into a temp state dir and print the digest. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { normalizeConfig, dateKeyOf } from '../lib/config.js';
import { fetchAllSources, buildDigest } from '../lib/sources.js';
import { fetchZhihuSearch, zhihuSecretOf } from '../lib/zhihu.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'daily-news-smoke-'));
const cfg = normalizeConfig({
  stateDir: dir,
  sources: ['60s', 'zhihu', 'baidu', 'weibo'],
  itemCount: 10,
  newsCount: 6,
  cacheMinutes: 0,
  zhihuSecret: process.env.ZHIHU_ACCESS_SECRET || '',
});
const now = new Date();
const today = dateKeyOf(now, cfg);
try {
  const results = await fetchAllSources(cfg, { forceFresh: true });
  console.log('--- source health ---');
  for (const r of results) {
    console.log(
      r.id,
      r.ok ? 'OK' : 'FAIL',
      r.fromCache ? `(cache${r.stale ? ',stale' : ''})` : '',
      r.ok ? `items=${r.items.length} news=${r.news.length}` : r.error,
    );
  }
  if (zhihuSecretOf(cfg)) {
    const zh = await fetchZhihuSearch(cfg, today);
    console.log('--- zhihu search ---', zh.ok ? `items=${zh.items.length}` : zh.error || zh.note);
    if (zh.ok && zh.items.length) {
      results.push({ id: 'zhihu_search', name: '知乎搜索', ok: true, items: zh.items, news: [] });
    }
  }
  const digest = buildDigest({ cfg, date: today, generatedAt: now, sourceResults: results });
  console.log('--- digest ---');
  console.log(digest.markdown);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
