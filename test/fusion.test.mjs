import assert from 'node:assert/strict';
import { parseHot, normalizeFocusTopics, fuseItems, renderFusedDigest } from '../lib/fusion.js';

// Heat labels
assert.equal(parseHot('780.86w'), 7808600);
assert.equal(parseHot('1504 万热度'), 15040000);
assert.equal(parseHot('113.1万'), 1131000);
assert.equal(parseHot(12345), 12345);
assert.equal(parseHot(''), 0);
console.log('parseHot ok');

// Focus topics: dedupe, trim, split on both comma styles and newlines
const topics = normalizeFocusTopics(' G20，珠海航展\n俄乌冲突,g20 ,  ,阿拉伯半岛');
assert.deepEqual(topics, ['G20', '珠海航展', '俄乌冲突', '阿拉伯半岛']);
console.log('normalizeFocusTopics ok');

const now = Date.parse('2026-12-15T20:00:00+08:00');

const CN_SOURCES = ['知乎热榜', '百度热搜', '微博热搜'];
const cnItems = CN_SOURCES.flatMap((source, s) =>
  Array.from({ length: 8 }, (_, i) => ({
    title: `${source}第 ${i + 1} 条`,
    url: `https://example.com/${s}/${i}`,
    hot: `${1500 - i * 100} 万热度`,
    source,
    sources: [source],
  })),
);
const worldItems = [
  {
    title: 'G20 summit opens in Miami with trade on the agenda',
    titleZh: 'G20 峰会在迈阿密开幕，贸易议题居首',
    translated: true,
    url: 'https://example.com/g20',
    source: 'BBC World',
    lang: 'en',
    publishedAt: '2026-12-15T10:00:00Z',
  },
  {
    title: 'Airshow returns to Zhuhai',
    titleZh: '珠海航展回归',
    translated: true,
    url: 'https://example.com/airshow',
    source: 'Reuters World',
    lang: 'en',
    publishedAt: '2026-12-14T10:00:00Z',
  },
];
const news = ['央行前 11 月贷款增加 11.64 万亿元，消费税部分品目 2027 年起后移至零售环节。'];

const fused = fuseItems({ cnItems, worldItems, news, limit: 20, focusTopics: topics, now });
assert.equal(fused.length, 20);
// Focus matches surface near the top (the weave may put a non-focus row at #1)
const head = fused.slice(0, 6);
assert.ok(head.some((i) => i.focus.length > 0), 'a focus match must appear within the head');
const headTitles = head.map((i) => i.title);
assert.ok(
  headTitles.some((t) => t.includes('G20')) && headTitles.some((t) => t.includes('珠海')),
  headTitles.join(' | '),
);
// Domestic heat, world wires and the brief are interleaved instead of blocked by kind
const headKinds = new Set(fused.slice(0, 10).map((i) => i.kind));
assert.deepEqual([...headKinds].sort(), ['brief', 'hot', 'world']);
// World rows keep the English original as a subtitle
assert.ok(fused.some((i) => i.kind === 'world' && i.subtitle.includes('G20 summit')));
// The daily brief is fused in as well
assert.ok(fused.some((i) => i.kind === 'brief'));
// Diversity: no single source may exceed a third of the list (focus matches exempt)
const counts = new Map();
for (const item of fused) counts.set(item.source, (counts.get(item.source) || 0) + 1);
for (const source of CN_SOURCES) {
  assert.ok((counts.get(source) || 0) <= 7, `${source} took ${counts.get(source)}`);
}
assert.ok(counts.size >= 4, `expected several sources, got ${counts.size}`);
// Ranks are 1..N
assert.deepEqual(fused.map((i) => i.rank), Array.from({ length: 20 }, (_, i) => i + 1));
console.log('fuseItems ok');

const md = renderFusedDigest({
  cfg: { timezone: '' },
  date: '2026-12-15',
  generatedAt: new Date(now),
  items: fused,
  sourceHealth: [
    { name: '知乎热榜', ok: true },
    { name: 'BBC World', ok: false, error: '超时' },
  ],
});
assert.match(md, /^# 此刻热点速报 · 2026-12-15/);
assert.match(md, /## 今日热点/);
assert.match(md, /1\. \[/);
assert.match(md, /〔关注：/);
assert.match(md, /G20 峰会在迈阿密开幕/);
assert.match(md, /源状态：知乎热榜 · BBC World（失败：超时）/);
assert.ok(!md.includes('## 国际媒体'), 'world section must be fused, not appended');
console.log('renderFusedDigest ok');

// An empty selection still yields a valid, honest document
const empty = renderFusedDigest({
  cfg: {},
  date: '2026-12-15',
  generatedAt: new Date(now),
  items: [],
  sourceHealth: [{ name: '知乎热榜', ok: false, error: '网络不可用' }],
});
assert.match(empty, /今日所有新闻源均不可用/);
console.log('renderFusedDigest empty ok');

console.log('fusion 6 pass');
