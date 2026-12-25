/** Render-check Ticker + NewsBoard by loading client.js with a mock module loader and a tiny React shim. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const clientPath = fileURLToPath(new URL('../client.js', import.meta.url));
const code = fs.readFileSync(clientPath, 'utf8');

// Minimal React shim: hooks are no-ops; h() builds a plain tree we can walk.
const React = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children: children.flat(Infinity).filter((c) => c != null && c !== false) };
  },
  useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  },
  useEffect() {},
  useRef(value) {
    return { current: value };
  },
};

let captured = null;
const sandbox = {
  window: {
    __ModuleLoader__: {
      load({ factory }) {
        captured = factory((name) => {
          if (name === 'react') return React;
          throw new Error('unexpected require ' + name);
        });
      },
    },
  },
  console,
};
vm.runInNewContext(code, sandbox, { filename: 'client.js' });
assert.ok(captured, 'client factory loaded');
assert.equal(captured.inject[0], 'slots');

// The factory only exposes apply(); components are closures. Re-run with an instrumented createElement
// that records the factory's internal component functions is not possible directly, so we instead
// validate the module's shape and use apply() with a fake slot ctx to ensure registration is clean.
const registered = [];
const effects = [];
const ctx = {
  slots: {
    inject(slot, fn) {
      registered.push({ slot, fn });
      return () => {};
    },
    register(spec, component) {
      return { spec, component };
    },
  },
  effect(fn) {
    const d = fn();
    if (typeof d === 'function') effects.push(d);
    return d;
  },
};
captured.apply(ctx);
assert.equal(registered.length, 2);
assert.deepEqual(registered.map((r) => r.slot), ['sidebar.panellist', 'main']);
const registrations = registered.map((r) => r.fn());
assert.equal(registrations[0].spec.id, 'daily-news');
assert.equal(registrations[1].spec.key, 'daily-news');
assert.equal(typeof registrations[0].component, 'function');
assert.equal(typeof registrations[1].component, 'function');
for (const d of effects) d();

test('CSS uses only public theme aliases and never status colours as body text', () => {
  const used = [...new Set(code.match(/--dsw-alias-[a-z0-9-]+/g) || [])].sort();
  const allowed = [
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-1',
    '--dsw-alias-border-l1',
    '--dsw-alias-border-l2',
    '--dsw-alias-brand-primary',
    '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary',
    '--dsw-alias-state-error-primary',
    '--dsw-alias-state-idle-primary',
    '--dsw-alias-state-success-primary',
    '--dsw-alias-state-warn-primary',
  ].sort();
  assert.deepEqual(used, allowed);
  assert.ok(!code.includes('label-tertiary'));
  assert.ok(!/\.dn-(error|ok|warn)\{[^}]*[;{]color:var\(--dsw-alias-state-/.test(code));
  assert.ok(!/\.dn-lead-hot\{[^}]*state-error/.test(code));
});

test('font roles follow the host and never fall below the 12px floor', () => {
  assert.ok(code.includes('--dn-base:var(--dn-fs, 1em)'));
  assert.ok(code.includes('font-size:max(12px,calc(var(--dn-base)*1))'));
  assert.ok(!code.includes('calc(var(--dn-fs,14px)'));
  const values = [...code.matchAll(/font-size:\s*([^;}]+)/g)].map((m) => m[1].trim());
  assert.ok(values.length > 20);
  for (const value of values) {
    if (value.includes('calc(')) assert.ok(value.includes('max(12px,'), 'floored font role: ' + value);
    const literal = /^(\d+(?:\.\d+)?)px$/.exec(value);
    if (literal) assert.ok(Number(literal[1]) >= 12, 'literal font-size below floor: ' + value);
  }
});

test('reduced motion covers hover and focus-within title paths as well as the ticker', () => {
  const start = code.indexOf('@media (prefers-reduced-motion:reduce)');
  assert.ok(start > 0);
  const block = code.slice(start, start + 900);
  assert.ok(/\.dn-ticker-track[^{}]*\{animation:none/.test(block));
  assert.ok(block.includes('.dn-fused-row:hover .dn-fused-title'));
  assert.ok(block.includes('.dn-fused-row:focus-within .dn-fused-title'));
  assert.ok(block.includes('white-space:normal'));
  assert.ok(block.includes('.dn-ticker-viewport{overflow-x:auto'));
});

test('no native window.confirm; English dictionary contains no hard-coded CJK punctuation', () => {
  assert.ok(!code.includes('window.confirm'));
  const start = code.indexOf('const DICT_EN = {');
  const end = code.indexOf('\n    };', start);
  assert.ok(start > 0 && end > start);
  const dict = code.slice(start, end);
  assert.ok(!/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(dict));
  // The same flow uses one verb: refresh stays 刷新, delivery stays 投递.
  assert.ok(!dict.includes('Re-deliver'));
});
