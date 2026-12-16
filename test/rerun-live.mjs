import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apply } from '../index.js';

const stateDir = process.argv[2] || path.join(os.homedir(), '.dsh', 'daily-news');
const effects = [];
const listeners = new Map();
const hostCtx = {
  effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
  webServer: { register() { return () => {}; } },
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
  logger() { return { info() {}, warn() {}, error() {} }; },
};

let tool = null;
apply(ctx, { stateDir, timezone: 'UTC+8' });
const agent = {
  ctx: {
    effect(fn) { const d = fn(); if (typeof d === 'function') effects.push(d); return d; },
    tools: { register(def) { tool = def; return () => {}; } },
  },
};
for (const fn of listeners.get('agent/created') || []) fn({ agent });
if (!tool) throw new Error('daily_news tool not registered');

const md = await tool.execute({ action: 'redo' });
console.log('markdown chars:', md.length);
console.log(md.slice(0, 1200));
const digest = JSON.parse(fs.readFileSync(path.join(stateDir, 'digests', md.match(/· (\d{4}-\d{2}-\d{2})/)[1] + '.json'), 'utf8'));
console.log('\nfused:', Array.isArray(digest.fused) ? digest.fused.length : 'MISSING');
console.log('kinds:', JSON.stringify(digest.fused?.reduce((acc, i) => { acc[i.kind] = (acc[i.kind] || 0) + 1; return acc; }, {})));
console.log('focus hits:', digest.fused?.filter((i) => i.focus.length).map((i) => `${i.rank}:${i.focus.join('|')}:${i.title.slice(0, 30)}`));
for (const d of effects) d();
