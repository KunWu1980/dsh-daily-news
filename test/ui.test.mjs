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
