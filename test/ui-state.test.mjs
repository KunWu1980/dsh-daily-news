/**
 * Offline state-machine tests for the panel in client.js.
 *
 * client.js is a browser module loaded through window.__ModuleLoader__.load(); this file runs it
 * in a vm with a tiny reactive React shim (hooks + effects + rerender) and a controllable fetch.
 * That lets us delay, abort and resolve individual requests and assert on the rendered tree.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { normalizeConfig } from '../lib/config.js';

const code = fs.readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8');

function jsonResponse(value, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => value };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

// A server status snapshot, shaped like lib/api.js getStatusPayload (GET /status).
function makeStatus(overrides = {}) {
  const digest = overrides.digest === undefined
    ? {
        date: '2026-12-23',
        generatedAt: '2026-12-23T08:00:00.000Z',
        title: '速报 2026-12-23',
        markdown: '# 此刻热点速报 · 2026-12-23\n\n- 旧闻 A',
        news: ['要闻一'],
        items: [],
        fused: [{ rank: 1, title: '标题甲', url: 'https://example.com/a', source: '来源甲', focus: [] }],
        sourceHealth: [],
      }
    : overrides.digest;
  return {
    ok: true,
    today: '2026-12-23',
    config: {
      enabled: true, time: '08:00', itemCount: 20, newsCount: 8, sources: ['60s', 'zhihu', 'baidu', 'weibo'],
      worldEnabled: true, worldTranslation: true, worldSources: [], focusTopics: [], fontSize: 14, fontFamily: 'auto',
      zhihuSecret: '', targets: [], ...overrides.config,
    },
    targetsCount: overrides.targetsCount === undefined ? 1 : overrides.targetsCount,
    zhihuConfigured: false, zhihuFromEnv: false,
    state: {
      lastRunDate: null, lastAttemptDate: null, lastRunAt: null, lastStatus: null, lastError: null,
      sourceHealth: null, delivery: null, ...overrides.state,
    },
    dates: overrides.dates || ['2026-12-23'],
    digest,
    nextRun: '2026-12-24T00:00:00.000Z',
  };
}

function createUi() {
  const h = {};
  h.requests = [];
  h.timers = [];
  h.timerSeq = 0;
  h.now = 0;
  h.focusLog = [];
  h.effectErrors = [];
  h.doc = {
    visibilityState: 'visible',
    activeElement: null,
    _listeners: new Map(),
    addEventListener(type, fn) { if (!this._listeners.has(type)) this._listeners.set(type, new Set()); this._listeners.get(type).add(fn); },
    removeEventListener(type, fn) { const s = this._listeners.get(type); if (s) s.delete(fn); },
    dispatch(type) { for (const fn of Array.from(this._listeners.get(type) || [])) fn({}); },
  };

  // ---- tiny React ----------------------------------------------------------------
  let currentInst = null;
  let hookIndex = 0;
  let needsRender = false;
  let renderGen = 0;
  const instances = new Map();
  const effectQueue = [];

  function makeEl(tag, props, path) {
    const el = {
      tagName: String(tag).toUpperCase(),
      _path: path,
      props,
      _attrs: {},
      _descendants: [],
      scrollWidth: 0,
      clientWidth: 0,
      focus() { h.doc.activeElement = el; h.focusLog.push(el); },
      setAttribute(k, v) { this._attrs[k] = String(v); },
      removeAttribute(k) { delete this._attrs[k]; },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); },
      querySelectorAll() { return this._descendants.filter((d) => d.tagName === 'BUTTON' && !(d.props && d.props.disabled)); },
      contains(other) { return other === this || this._descendants.includes(other); },
      get isConnected() { return true; },
    };
    return el;
  }

  function queueEffect(fn, deps) {
    const inst = currentInst;
    const idx = hookIndex++;
    let slot = inst.hooks[idx];
    if (!slot) slot = inst.hooks[idx] = { kind: 'effect', deps: undefined, cleanup: null, pending: null };
    const changed = deps === undefined || !Array.isArray(slot.deps)
      || deps.length !== slot.deps.length || deps.some((d, i) => !Object.is(d, slot.deps[i]));
    if (changed) {
      slot.deps = deps === undefined ? undefined : Array.from(deps);
      slot.pending = fn;
      effectQueue.push({ inst, slot });
    }
  }

  const React = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat(Infinity).filter((c) => c != null && c !== false && c !== true) };
    },
    useState(initial) {
      const inst = currentInst;
      const idx = hookIndex++;
      let slot = inst.hooks[idx];
      if (!slot) slot = inst.hooks[idx] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial };
      const set = (value) => {
        if (inst.dead) return;
        const prev = slot.value;
        const next = typeof value === 'function' ? value(prev) : value;
        if (Object.is(prev, next)) return;
        slot.value = next;
        needsRender = true;
      };
      return [slot.value, set];
    },
    useRef(initial) {
      const inst = currentInst;
      const idx = hookIndex++;
      let slot = inst.hooks[idx];
      if (!slot) slot = inst.hooks[idx] = { kind: 'ref', ref: { current: initial } };
      return slot.ref;
    },
    useEffect(fn, deps) { queueEffect(fn, deps); },
    useLayoutEffect(fn, deps) { queueEffect(fn, deps); },
  };

  function cleanupInstance(inst) {
    if (inst.dead) return;
    inst.dead = true;
    for (const slot of inst.hooks) {
      if (slot && slot.kind === 'effect' && typeof slot.cleanup === 'function') {
        try { slot.cleanup(); } catch (e) { h.effectErrors.push(e); }
        slot.cleanup = null;
      }
    }
  }

  function childSegment(child, index) {
    const key = child && typeof child === 'object' && child.props ? child.props.key : undefined;
    return key != null ? 'k' + key : 'i' + index;
  }

  function renderNode(node, path) {
    if (node == null || typeof node !== 'object') return node;
    if (Array.isArray(node)) return node.map((c, i) => renderNode(c, path + '/' + childSegment(c, i)));
    if (typeof node.type === 'function') {
      let inst = instances.get(path);
      if (!inst || inst.type !== node.type) {
        if (inst) cleanupInstance(inst);
        inst = { type: node.type, hooks: [], path, dead: false, gen: 0 };
        instances.set(path, inst);
      }
      inst.gen = renderGen;
      const prevInst = currentInst;
      const prevIdx = hookIndex;
      currentInst = inst;
      hookIndex = 0;
      let out;
      try { out = node.type(node.props); } finally { currentInst = prevInst; hookIndex = prevIdx; }
      return { __component: true, node: renderNode(out, path + '/r') };
    }
    const props = node.props || {};
    const kids = (node.children || []).map((c, i) => renderNode(c, path + '/' + childSegment(c, i)));
    const el = makeEl(node.type, props, path);
    const desc = [];
    const collect = (n) => {
      if (!n) return;
      if (Array.isArray(n)) { n.forEach(collect); return; }
      if (typeof n !== 'object') return;
      if (n.__component) { collect(n.node); return; }
      if (n.__dom) {
        desc.push(n.__dom);
        // Only direct host descendants belong to this element's subtree. Children of a
        // nested host element are already in its own list, so recurse for all of them too.
        (n.children || []).forEach(collect);
      }
    };
    kids.forEach(collect);
    el._descendants = desc;
    if (props.ref) {
      if (typeof props.ref === 'function') props.ref(el);
      else props.ref.current = el;
    }
    return { __dom: el, __host: true, type: node.type, props, children: kids };
  }

  h.render = function render(maxPasses = 20) {
    for (let pass = 0; pass < maxPasses; pass++) {
      needsRender = false;
      renderGen += 1;
      h.tree = renderNode(h.rootElement, 'R');
      for (const [path, inst] of Array.from(instances)) {
        if (inst.gen !== renderGen) { cleanupInstance(inst); instances.delete(path); }
      }
      while (effectQueue.length) {
        const { inst, slot } = effectQueue.shift();
        if (inst.dead || !inst.hooks.includes(slot)) continue;
        const fn = slot.pending;
        slot.pending = null;
        if (typeof slot.cleanup === 'function') {
          try { slot.cleanup(); } catch (e) { h.effectErrors.push(e); }
        }
        slot.cleanup = null;
        if (typeof fn === 'function') {
          let out;
          try { out = fn(); } catch (e) { h.effectErrors.push(e); }
          if (typeof out === 'function') slot.cleanup = out;
        }
      }
      if (!needsRender && effectQueue.length === 0) break;
    }
    if (h.effectErrors.length) throw h.effectErrors[0];
  };

  h.unmount = function unmount() {
    for (const inst of instances.values()) cleanupInstance(inst);
    instances.clear();
    h.tree = null;
  };

  h.settle = async function settle(turns = 8) {
    for (let i = 0; i < turns; i++) {
      await new Promise((resolve) => setImmediate(resolve));
      h.render();
    }
    h.render();
  };

  // ---- controllable timers and fetch ------------------------------------------------
  h.setTimeout = (fn, ms) => {
    const id = ++h.timerSeq;
    h.timers.push({ id, fn, at: h.now + (Number(ms) || 0) });
    return id;
  };
  h.clearTimeout = (id) => {
    const i = h.timers.findIndex((t) => t.id === id);
    if (i >= 0) h.timers.splice(i, 1);
  };
  h.advance = (ms) => {
    h.now += ms;
    for (let guard = 0; guard < 100; guard++) {
      h.timers.sort((a, b) => a.at - b.at);
      const due = h.timers.find((t) => t.at <= h.now);
      if (!due) break;
      h.timers.splice(h.timers.indexOf(due), 1);
      due.fn();
    }
  };

  h.responder = () => Promise.reject(new Error('unexpected fetch'));
  h.requests = [];
  h.fetch = (url, options = {}) => {
    const req = {
      url: String(url),
      method: options.method || 'GET',
      body: options.body ? JSON.parse(options.body) : null,
      signal: options.signal,
    };
    h.requests.push(req);
    return new Promise((resolve, reject) => {
      const signal = options.signal;
      let settled = false;
      const onAbort = () => {
        if (settled) return;
        settled = true;
        reject(signal.reason || new DOMException('Aborted', 'AbortError'));
      };
      if (signal) {
        if (signal.aborted) { onAbort(); return; }
        signal.addEventListener('abort', onAbort, { once: true });
      }
      let p;
      try { p = h.responder(req); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then((v) => {
        if (settled) return;
        settled = true;
        resolve(v);
      }, (e) => {
        if (settled) return;
        settled = true;
        reject(e);
      });
    });
  };

  // ---- load the client module in an isolated vm -------------------------------------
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
    document: h.doc,
    fetch: h.fetch,
    setTimeout: h.setTimeout,
    clearTimeout: h.clearTimeout,
    AbortController,
    DOMException,
    queueMicrotask,
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'client.js' });
  assert.ok(captured, 'client factory loaded');

  const registered = [];
  const ctx = {
    slots: {
      inject(slot, fn) { registered.push({ slot, fn }); return () => {}; },
      register(spec, component) { return { spec, component }; },
    },
    effect(fn) { const d = fn(); return d; },
  };
  captured.apply(ctx);
  const regs = registered.map((r) => r.fn());
  h.registrations = regs;
  h.Panel = regs.find((r) => r.spec && r.spec.name === 'main').component;
  h.rootElement = { type: h.Panel, props: {}, children: [] };
  return h;
}

// ---- tree helpers ---------------------------------------------------------------------
function walk(node, fn) {
  if (!node) return;
  if (Array.isArray(node)) { node.forEach((n) => walk(n, fn)); return; }
  if (typeof node !== 'object') return;
  if (node.__component) { walk(node.node, fn); return; }
  if (node.__host) fn(node);
  if (node.children) node.children.forEach((c) => walk(c, fn));
}

function textOf(node) {
  if (node == null || node === false) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node.__component) return textOf(node.node);
  if (node.__host) return node.type === 'style' ? '' : (node.children || []).map(textOf).join('');
  return '';
}

function hosts(tree, pred) {
  const out = [];
  walk(tree, (n) => { if (pred(n)) out.push(n); });
  return out;
}
function byId(tree, id) { return hosts(tree, (n) => n.props && n.props.id === id)[0]; }
function buttons(tree) { return hosts(tree, (n) => n.type === 'button'); }
function buttonByText(tree, text) {
  return buttons(tree).find((b) => textOf(b).includes(text));
}
function buttonExact(tree, text) {
  return buttons(tree).find((b) => textOf(b).trim() === text);
}
function byClass(tree, name) {
  return hosts(tree, (n) => String((n.props && n.props.className) || '').split(/\s+/).includes(name))[0];
}
function pageText(tree) { return textOf(tree); }

function abortable() {
  const d = deferred();
  return d;
}

function statusResponse(status) { return Promise.resolve(jsonResponse(status)); }

// Request index helper: wait until a request matching predicate was recorded.
async function waitForRequest(h, pred, limit = 10) {
  for (let i = 0; i < limit; i++) {
    const found = h.requests.find(pred);
    if (found) return found;
    await new Promise((r) => setImmediate(r));
  }
  return h.requests.find(pred);
}

test('harness: initial mount loads status and renders the digest', async () => {
  const h = createUi();
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus()));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus() }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题甲'));
  assert.equal(h.requests[0].url.startsWith('/daily-news/api/status'), true);
  assert.equal(h.effectErrors.length, 0);
  h.unmount();
});

test('config: fontSize 0 follows the host; explicit sizes keep the 11–20 range', () => {
  assert.equal(normalizeConfig({}).fontSize, 0);
  assert.equal(normalizeConfig({ fontSize: 16 }).fontSize, 16);
  assert.equal(normalizeConfig({ fontSize: 1 }).fontSize, 11);
  assert.equal(normalizeConfig({ fontSize: 99 }).fontSize, 20);
});

function loadedHandler(status) {
  return (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(status));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
}

test('N-01: a background refresh response cannot overwrite an unsaved draft', async () => {
  const h = createUi();
  const runDef = deferred();
  const base = makeStatus({ config: { focusTopics: ['旧话题'], time: '08:00' } });
  const refreshed = makeStatus({ config: { focusTopics: ['服务端新话题'], time: '09:30', fontSize: 18 } });
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return runDef.promise;
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  assert.equal(byId(h.tree, 'dn-focus').props.value, '旧话题');
  byId(h.tree, 'dn-focus').props.onChange({ target: { value: '我的草稿' } });
  h.render();
  assert.equal(byId(h.tree, 'dn-focus').props.value, '我的草稿');
  runDef.resolve(jsonResponse({ ok: true, result: {}, status: refreshed }));
  await h.settle();
  assert.equal(byId(h.tree, 'dn-focus').props.value, '我的草稿', 'draft survives the background response');
  assert.equal(byId(h.tree, 'dn-time').props.value, '08:00', 'other drafted fields are not reset either');
  h.unmount();
});

test('N-01: save is visibly disabled with a reason while a background refresh owns the write slot', async () => {
  const h = createUi();
  const runDef = deferred();
  const base = makeStatus();
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return runDef.promise;
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  const saveBtn = buttonExact(h.tree, '保存设置');
  assert.ok(saveBtn);
  assert.equal(saveBtn.props.disabled, true);
  assert.match(saveBtn.props.title, /正在刷新新闻/);
  assert.ok(pageText(h.tree).includes('正在刷新新闻，完成前其他操作不可用'));
  const before = h.requests.length;
  saveBtn.props.onClick();
  h.render();
  await h.settle(2);
  assert.equal(h.requests.slice(before).filter((r) => r.url === '/daily-news/api/config').length, 0);
  runDef.resolve(jsonResponse({ ok: true, result: {}, status: base }));
  await h.settle();
  assert.equal(buttonExact(h.tree, '保存设置').props.disabled, false);
  h.unmount();
});

test('N-01: typing during an in-flight save survives the success callback', async () => {
  const h = createUi();
  const cfg = makeStatus().config;
  let configDef = null;
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus()));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus() }));
    if (req.url === '/daily-news/api/config') {
      configDef = deferred();
      return configDef.promise;
    }
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  byId(h.tree, 'dn-focus').props.onChange({ target: { value: '先写 A' } });
  h.render();
  buttonExact(h.tree, '保存设置').props.onClick();
  h.render();
  assert.ok(configDef, 'save request issued');
  assert.equal(h.requests.filter((r) => r.url === '/daily-news/api/config').length, 1);
  assert.equal(buttonExact(h.tree, '保存中…').props.disabled, true);
  const ta = byId(h.tree, 'dn-focus');
  assert.equal(Boolean(ta.props.disabled), false, 'the field stays editable while saving');
  ta.props.onChange({ target: { value: '先写 A，保存中又写 B' } });
  h.render();
  const respCfg = { ...cfg, focusTopics: ['先写 A'], time: '09:30' };
  configDef.resolve(jsonResponse({ ok: true, config: respCfg, status: makeStatus({ config: respCfg }) }));
  await h.settle();
  assert.equal(byId(h.tree, 'dn-focus').props.value, '先写 A，保存中又写 B', 'newer input wins over the saved snapshot');
  assert.ok(byId(h.tree, 'dn-settings-panel'), 'settings stay open because newer edits are unsaved');
  assert.ok(pageText(h.tree).includes('保存期间继续输入的内容尚未保存'));
  assert.equal(buttonExact(h.tree, '保存设置').props.disabled, false);
  h.unmount();
});

test('N-01/N-07: switching date during a background refresh keeps the run slot releasable', async () => {
  const h = createUi();
  const runDef = deferred();
  const dateDef = deferred();
  const base = makeStatus({ dates: ['2026-12-23', '2026-12-22'] });
  const s22 = makeStatus({
    dates: ['2026-12-23', '2026-12-22'],
    digest: {
      ...makeStatus().digest,
      date: '2026-12-22',
      title: '速报 2026-12-22',
      markdown: '# 此刻热点速报 · 2026-12-22\n\n- 旧闻 B',
      fused: [{ rank: 1, title: '标题乙', url: 'https://example.com/b', source: '来源乙', focus: [] }],
    },
  });
  h.responder = (req) => {
    if (req.url.includes('date=2026-12-22')) return dateDef.promise;
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return runDef.promise;
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  assert.ok(pageText(h.tree).includes('正在加载日期'));
  dateDef.resolve(jsonResponse(s22));
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题乙'));
  assert.ok(textOf(hosts(h.tree, (n) => n.type === 'h1')[0]).includes('2026-12-22'));
  runDef.resolve(jsonResponse({ ok: true, result: {}, status: base }));
  await h.settle();
  const refresh = buttonExact(h.tree, '刷新新闻');
  assert.ok(refresh, 'refresh label restored after the run finishes');
  assert.equal(refresh.props.disabled, false, 'the run initiator released its own pending state');
  h.unmount();
});

test('N-01: rapid date switches ignore the older response and abort its request', async () => {
  const h = createUi();
  const d22 = deferred();
  const d21 = deferred();
  const dates = ['2026-12-23', '2026-12-22', '2026-12-21'];
  const base = makeStatus({ dates });
  const mk = (date) => makeStatus({
    dates,
    digest: {
      ...makeStatus().digest,
      date,
      title: '速报 ' + date,
      markdown: '# 此刻热点速报 · ' + date + '\n\n- 内容 ' + date,
      fused: [{ rank: 1, title: '标题 ' + date, url: 'https://example.com/' + date, source: '来源', focus: [] }],
    },
  });
  h.responder = (req) => {
    if (req.url.includes('date=2026-12-22')) return d22.promise;
    if (req.url.includes('date=2026-12-21')) return d21.promise;
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-21' } });
  h.render();
  const r22 = h.requests.find((r) => r.url.includes('date=2026-12-22'));
  const r21 = h.requests.find((r) => r.url.includes('date=2026-12-21'));
  assert.equal(r22.signal.aborted, true, 'the previous date read is aborted');
  assert.equal(r21.signal.aborted, false);
  d21.resolve(jsonResponse(mk('2026-12-21')));
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题 2026-12-21'));
  d22.resolve(jsonResponse(mk('2026-12-22')));
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题 2026-12-21'));
  assert.ok(!pageText(h.tree).includes('标题 2026-12-22'));
  assert.ok(textOf(hosts(h.tree, (n) => n.type === 'h1')[0]).includes('2026-12-21'));
  h.unmount();
});

test('N-01: unmount aborts pending read and run requests without leaving a pending state', async () => {
  const h = createUi();
  const statusDef = deferred();
  const runDef = deferred();
  h.responder = (req) => (req.url.endsWith('/run') ? runDef.promise : statusDef.promise);
  h.render();
  assert.equal(h.requests.length, 2);
  h.unmount();
  assert.ok(h.requests.every((r) => r.signal && r.signal.aborted));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(h.effectErrors.length, 0);
});

test('N-06: initial /status and /run failures leave a reachable error and retry, not a stuck loader', async () => {
  const h = createUi();
  let fail = true;
  const base = makeStatus();
  h.responder = (req) => {
    if (fail) {
      if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: false, error: '生成失败' }, 500));
      return Promise.resolve(jsonResponse({ ok: false, error: '服务不可用' }, 500));
    }
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  assert.ok(!byClass(h.tree, 'dn-wrap').props['aria-busy'], 'aria-busy clears after both requests fail');
  assert.ok(!pageText(h.tree).includes('加载中…'));
  assert.ok(pageText(h.tree).includes('加载失败：服务不可用'));
  assert.ok(pageText(h.tree).includes('刷新失败：生成失败'));
  const paper = byClass(h.tree, 'dn-paper');
  assert.ok(paper);
  assert.ok(hosts(paper, (n) => n.props && n.props.role === 'alert').length >= 1);
  const firstRetry = buttonExact(paper, '重试');
  assert.ok(firstRetry && !firstRetry.props.disabled);
  fail = false;
  firstRetry.props.onClick();
  h.render();
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题甲'));
  assert.ok(!pageText(h.tree).includes('加载失败：'));
  assert.ok(pageText(h.tree).includes('刷新失败：生成失败'), 'the separate run error is still shown');
  buttonExact(h.tree, '重试').props.onClick();
  h.render();
  await h.settle();
  assert.ok(!pageText(h.tree).includes('刷新失败：'));
  assert.ok(pageText(h.tree).includes('已刷新新闻'));
  h.unmount();
});

test('N-06: a later successful /run clears the earlier /status error (no stale error)', async () => {
  const h = createUi();
  const base = makeStatus();
  h.responder = (req) => {
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.resolve(jsonResponse({ ok: false, error: '状态暂不可用' }, 500));
  };
  h.render();
  await h.settle();
  assert.ok(pageText(h.tree).includes('标题甲'));
  assert.ok(!pageText(h.tree).includes('加载失败：'));
  assert.ok(!pageText(h.tree).includes('刷新失败：'));
  assert.equal(byClass(h.tree, 'dn-wrap').props['aria-busy'], undefined);
  h.unmount();
});

test('N-07: a failed date switch keeps title and body on the committed date and offers retry', async () => {
  const h = createUi();
  let failDate = true;
  const dates = ['2026-12-23', '2026-12-22'];
  const base = makeStatus({ dates });
  const s22 = makeStatus({
    dates,
    digest: {
      ...makeStatus().digest,
      date: '2026-12-22',
      title: '速报 2026-12-22',
      markdown: '# 此刻热点速报 · 2026-12-22\n\n- 新内容',
      fused: [{ rank: 1, title: '标题乙', url: 'https://example.com/b', source: '来源乙', focus: [] }],
    },
  });
  h.responder = (req) => {
    if (req.url.includes('date=2026-12-22')) {
      return failDate
        ? Promise.resolve(jsonResponse({ ok: false, error: '读取失败' }, 500))
        : Promise.resolve(jsonResponse(s22));
    }
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  assert.ok(textOf(hosts(h.tree, (n) => n.type === 'h1')[0]).includes('2026-12-23'));
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  await h.settle();
  const h1 = textOf(hosts(h.tree, (n) => n.type === 'h1')[0]);
  assert.ok(h1.includes('2026-12-23'));
  assert.ok(!h1.includes('2026-12-22'));
  assert.ok(pageText(h.tree).includes('标题甲'), 'body stays on the committed date');
  assert.ok(!pageText(h.tree).includes('标题乙'));
  assert.equal(byClass(h.tree, 'dn-date-select').props.value, '2026-12-23');
  assert.ok(pageText(h.tree).includes('日期加载失败： 2026-12-22: 读取失败'));
  const dateAlert = hosts(h.tree, (n) => String((n.props && n.props.className) || '').includes('dn-alert')
    && textOf(n).includes('日期加载失败'))[0];
  assert.ok(dateAlert && dateAlert.props.role === 'alert');
  failDate = false;
  buttonExact(dateAlert, '重试').props.onClick();
  h.render();
  await h.settle();
  assert.ok(textOf(hosts(h.tree, (n) => n.type === 'h1')[0]).includes('2026-12-22'));
  assert.ok(pageText(h.tree).includes('标题乙'));
  assert.ok(!pageText(h.tree).includes('日期加载失败：'));
  h.unmount();
});

test('N-08: a delivery timeout is shown as unconfirmed and can be verified without resending', async () => {
  const h = createUi();
  let opId = null;
  let deliverDef = null;
  const srvStatus = () => makeStatus({
    targetsCount: 1,
    state: opId ? {
      deliveryOpId: opId,
      deliveryOpIds: [opId],
      delivery: { ok: true, okCount: 1, total: 1, results: [{ type: 'webhook', ok: true }] },
    } : {},
  });
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(srvStatus()));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: srvStatus() }));
    if (req.url === '/daily-news/api/deliver') {
      opId = req.body.operationId;
      deliverDef = deferred();
      return deliverDef.promise;
    }
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  assert.equal(typeof opId, 'string');
  assert.ok(opId.length >= 8);
  h.advance(120000);
  h.render();
  await h.settle();
  const text1 = pageText(h.tree);
  assert.ok(text1.includes('投递结果未确认'));
  assert.ok(!text1.includes('操作失败：'), 'timeout must not read as an ordinary failure');
  assert.ok(buttonByText(h.tree, '投递待确认'));
  assert.equal(buttonByText(h.tree, '投递待确认').props.disabled, true);
  assert.ok(buttonExact(h.tree, '核对投递状态'));
  assert.ok(buttonExact(h.tree, '按同一编号重试'));
  const before = h.requests.length;
  buttonByText(h.tree, '投递待确认').props.onClick();
  h.render();
  await h.settle(2);
  assert.equal(h.requests.slice(before).filter((r) => r.url === '/daily-news/api/deliver').length, 0);
  buttonExact(h.tree, '核对投递状态').props.onClick();
  h.render();
  await h.settle();
  const text2 = pageText(h.tree);
  assert.ok(!text2.includes('投递结果未确认'));
  assert.ok(text2.includes('已投递 (1/1)'));
  assert.equal(buttonExact(h.tree, '重新投递').props.disabled, false);
  h.unmount();
});

test('N-08: retrying an unconfirmed delivery reuses the same operation id (never a fresh one)', async () => {
  const h = createUi();
  const ids = [];
  let deliverDef = null;
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus({ targetsCount: 1 })));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus({ targetsCount: 1 }) }));
    if (req.url === '/daily-news/api/deliver') {
      ids.push(req.body.operationId);
      if (ids.length === 1) {
        deliverDef = deferred();
        return deliverDef.promise;
      }
      return Promise.resolve(jsonResponse({
        ok: true,
        result: { delivery: { ok: true, okCount: 1, total: 1, results: [{ type: 'webhook', ok: true }] } },
        status: makeStatus({ targetsCount: 1 }),
      }));
    }
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  h.advance(120000);
  h.render();
  await h.settle();
  assert.ok(buttonExact(h.tree, '按同一编号重试'));
  buttonExact(h.tree, '按同一编号重试').props.onClick();
  h.render();
  await h.settle();
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);
  assert.ok(!pageText(h.tree).includes('投递结果未确认'));
  assert.ok(pageText(h.tree).includes('已投递 (1/1)'));
  h.unmount();
});

test('N-08: a definite server-side delivery failure stays an ordinary retryable error', async () => {
  const h = createUi();
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus({ targetsCount: 1 })));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus({ targetsCount: 1 }) }));
    if (req.url === '/daily-news/api/deliver') {
      return Promise.resolve(jsonResponse({
        ok: false,
        error: '全部渠道失败',
        result: { delivery: { ok: false, okCount: 0, total: 1, results: [{ type: 'webhook', ok: false, error: 'HTTP 500' }] } },
      }));
    }
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  const txt = pageText(h.tree);
  assert.ok(txt.includes('操作失败：全部渠道失败'));
  assert.ok(!txt.includes('投递结果未确认'));
  assert.equal(buttonExact(h.tree, '重新投递').props.disabled, false);
  h.unmount();
});

test('N-05: clear-history uses an accessible dialog with cancel, Esc, focus return, then POSTs', async () => {
  const h = createUi();
  let purged = 0;
  const base = makeStatus({ dates: ['2026-12-23', '2026-12-22'] });
  h.responder = (req) => {
    if (req.url === '/daily-news/api/purge') {
      purged += 1;
      return Promise.resolve(jsonResponse({ ok: true, result: { removed: ['2026-12-22'] }, status: base }));
    }
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  buttonExact(h.tree, '清除历史新闻').props.onClick();
  h.render();
  let dialog = hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog')[0];
  assert.ok(dialog);
  assert.equal(dialog.props['aria-modal'], 'true');
  assert.equal(dialog.props['aria-labelledby'], 'dn-purge-title');
  assert.equal(dialog.props['aria-describedby'], 'dn-purge-desc');
  assert.ok(textOf(dialog).includes('清除历史速报？'));
  assert.ok(textOf(dialog).includes('将删除除今天以外的全部历史速报记录'));
  assert.equal(h.doc.activeElement, buttonExact(dialog, '取消').__dom, 'safe choice receives focus');
  const wrap = byClass(h.tree, 'dn-wrap');
  assert.equal(wrap.props['aria-hidden'], 'true');
  assert.equal(wrap.__dom.getAttribute('inert'), '');
  assert.equal(purged, 0);
  buttonExact(dialog, '取消').props.onClick();
  h.render();
  assert.equal(hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog').length, 0);
  assert.equal(h.doc.activeElement, buttonExact(h.tree, '清除历史新闻').__dom, 'focus returns to the trigger');
  assert.equal(byClass(h.tree, 'dn-wrap').props['aria-hidden'], undefined);
  assert.equal(byClass(h.tree, 'dn-wrap').__dom.getAttribute('inert'), null);
  buttonExact(h.tree, '清除历史新闻').props.onClick();
  h.render();
  dialog = hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog')[0];
  dialog.props.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  h.render();
  assert.equal(hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog').length, 0);
  assert.equal(h.doc.activeElement, buttonExact(h.tree, '清除历史新闻').__dom, 'Esc returns focus too');
  buttonExact(h.tree, '清除历史新闻').props.onClick();
  h.render();
  dialog = hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog')[0];
  buttonExact(dialog, '确认清除历史').props.onClick();
  h.render();
  assert.equal(hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog').length, 0);
  assert.equal(h.requests.filter((r) => r.url === '/daily-news/api/purge').length, 1);
  await h.settle();
  assert.ok(pageText(h.tree).includes('已清除历史记录： 1'));
  assert.equal(purged, 1);
  h.unmount();
});

test('N-02: ticker decorative copies are aria-hidden non-links; only originals are reachable', async () => {
  const h = createUi();
  const digest = {
    ...makeStatus().digest,
    fused: [
      { rank: 1, title: '头条一', url: 'https://example.com/1', source: '甲', focus: [] },
      { rank: 2, title: '头条二', url: 'https://example.com/2', source: '乙', focus: [] },
    ],
  };
  h.responder = loadedHandler(makeStatus({ digest }));
  h.render();
  await h.settle();
  const ticker = byClass(h.tree, 'dn-ticker');
  assert.ok(ticker);
  const links = hosts(ticker, (n) => n.type === 'a');
  assert.equal(links.length, 2, 'one link per original row in the ticker');
  assert.deepEqual(links.map((a) => a.props.href).sort(), ['https://example.com/1', 'https://example.com/2']);
  const items = hosts(ticker, (n) => String((n.props && n.props.className) || '').split(/\s+/).includes('dn-ticker-item'));
  assert.equal(items.length, 4);
  const duplicates = items.filter((i) => i.props['aria-hidden'] === 'true');
  assert.equal(duplicates.length, 2);
  for (const d of duplicates) assert.equal(hosts(d, (n) => n.type === 'a').length, 0);
  assert.equal(links.every((l) => l.props.tabIndex !== -1), true);
  h.unmount();
});

test('N-03: settings expose fieldsets, aria-expanded/controls and every button is type=button', async () => {
  const h = createUi();
  h.responder = loadedHandler(makeStatus());
  h.render();
  await h.settle();
  const initial = buttons(h.tree);
  assert.ok(initial.length > 3);
  for (const b of initial) assert.equal(b.props.type, 'button', `button "${textOf(b)}" must set type`);
  let toggle = buttonExact(h.tree, '设置');
  assert.equal(toggle.props['aria-expanded'], 'false');
  assert.equal(toggle.props['aria-controls'], 'dn-settings-panel');
  toggle.props.onClick();
  h.render();
  toggle = buttonExact(h.tree, '设置');
  assert.equal(toggle.props['aria-expanded'], 'true');
  assert.ok(byId(h.tree, 'dn-settings-panel'));
  const fieldsets = hosts(h.tree, (n) => n.type === 'fieldset');
  assert.equal(fieldsets.length, 2);
  for (const fs of fieldsets) {
    const legend = hosts(fs, (n) => n.type === 'legend')[0];
    assert.ok(legend && textOf(legend).trim().length > 0);
    assert.ok(hosts(fs, (n) => n.type === 'input' && n.props.type === 'checkbox').length > 0);
  }
  for (const b of buttons(h.tree)) assert.equal(b.props.type, 'button');
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  assert.equal(buttonExact(h.tree, '设置').props['aria-expanded'], 'false');
  h.unmount();
});

test('N-09: source health has text states, focusable details, and partial delivery is an alert', async () => {
  const h = createUi();
  const health = [
    { id: 'a', name: '源甲', ok: true, stale: false, count: 3 },
    { id: 'b', name: '源乙', ok: false, error: 'HTTP 500' },
    { id: 'c', name: '源丙', ok: true, stale: true, note: '缓存未过期' },
  ];
  const st = makeStatus({
    digest: { ...makeStatus().digest, sourceHealth: health },
    state: {
      sourceHealth: health,
      delivery: {
        total: 2,
        okCount: 1,
        results: [{ type: 'webhook', ok: true }, { type: 'webhook', ok: false, error: 'HTTP 500' }],
      },
    },
  });
  h.responder = loadedHandler(st);
  h.render();
  await h.settle();
  const txt = pageText(h.tree);
  assert.ok(txt.includes('源甲 3 正常'));
  assert.ok(txt.includes('源乙 失败'));
  assert.ok(txt.includes('源丙 缓存'));
  const details = hosts(h.tree, (n) => n.type === 'details');
  assert.equal(details.length, 2, 'reasons/notes are expandable, not title-only');
  for (const d of details) assert.equal(hosts(d, (n) => n.type === 'summary').length, 1);
  for (const s of hosts(h.tree, (n) => n.type === 'summary')) {
    assert.ok(s.props['aria-label'] && s.props['aria-label'].length > 0);
  }
  assert.ok(txt.includes('HTTP 500'));
  assert.ok(txt.includes('缓存未过期'));
  const partial = hosts(h.tree, (n) => String((n.props && n.props.className) || '').includes('dn-alert')
    && textOf(n).includes('部分投递失败'))[0];
  assert.ok(partial);
  assert.equal(partial.props.role, 'alert');
  assert.ok(txt.includes('webhook（HTTP 500）'));
  h.unmount();
});

test('date intent: a user-selected archive survives /run arriving before or after the date response', async () => {
  for (const order of ['date-first', 'run-first']) {
    const h = createUi();
    const dates = ['2026-12-22', '2026-12-23'];
    const base = makeStatus({ dates });
    const yesterday = makeStatus({
      dates,
      digest: {
        ...makeStatus().digest,
        date: '2026-12-22',
        title: '速报 2026-12-22',
        markdown: '# 此刻热点速报 · 2026-12-22\n\n- 旧闻 B',
        fused: [{ rank: 1, title: '标题昨天', url: 'https://example.com/y', source: '来源乙', focus: [] }],
      },
    });
    const runDef = deferred();
    const dateDef = deferred();
    h.responder = (req) => {
      if (req.url.includes('date=2026-12-22')) return dateDef.promise;
      if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
      if (req.url === '/daily-news/api/run') return runDef.promise;
      return Promise.reject(new Error('unexpected ' + req.url));
    };
    h.render();
    await h.settle();
    assert.ok(pageText(h.tree).includes('标题甲'));
    byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
    h.render();
    if (order === 'date-first') {
      dateDef.resolve(jsonResponse(yesterday));
      await h.settle();
      assert.ok(pageText(h.tree).includes('标题昨天'));
      runDef.resolve(jsonResponse({ ok: true, result: {}, status: base }));
      await h.settle();
    } else {
      runDef.resolve(jsonResponse({ ok: true, result: {}, status: base }));
      await h.settle();
      assert.ok(pageText(h.tree).includes('标题甲'), 'the run response is adopted while the date read is pending');
      dateDef.resolve(jsonResponse(yesterday));
      await h.settle();
    }
    const text = pageText(h.tree);
    assert.ok(text.includes('标题昨天'), `${order}: the chosen body remains`);
    assert.ok(!text.includes('标题甲'), `${order}: today's digest must not replace the chosen one`);
    const h1 = textOf(hosts(h.tree, (n) => n.type === 'h1')[0]);
    assert.ok(h1.includes('2026-12-22'), `${order}: title date matches the body`);
    assert.ok(!h1.includes('2026-12-23'), `${order}: title did not switch back to today`);
    assert.equal(byClass(h.tree, 'dn-date-select').props.value, '2026-12-22');
    assert.equal(h.effectErrors.length, 0);
    h.unmount();
  }
});

test('N-07: a date failure is reported even if a /run snapshot landed while it was in flight', async () => {
  const h = createUi();
  const dates = ['2026-12-22', '2026-12-23'];
  const base = makeStatus({ dates });
  const runDef = deferred();
  const dateDef = deferred();
  h.responder = (req) => {
    if (req.url.includes('date=2026-12-22')) return dateDef.promise;
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return runDef.promise;
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  runDef.resolve(jsonResponse({ ok: true, result: {}, status: base }));
  await h.settle();
  dateDef.resolve(jsonResponse({ ok: false, error: '读取失败' }, 500));
  await h.settle();
  assert.ok(pageText(h.tree).includes('日期加载失败： 2026-12-22: 读取失败'));
  assert.ok(textOf(hosts(h.tree, (n) => n.type === 'h1')[0]).includes('2026-12-23'));
  assert.ok(pageText(h.tree).includes('标题甲'));
  assert.equal(byClass(h.tree, 'dn-date-select').props.value, '2026-12-23');
  h.unmount();
});

test('N-08: after a partial delivery the main button resumes with the same operation id', async () => {
  const h = createUi();
  const ids = [];
  let deliverCalls = 0;
  const partial = { ok: true, okCount: 1, total: 2, results: [{ type: 'webhook', ok: true }, { type: 'webhook', ok: false, error: 'B down' }] };
  const full = { ok: true, okCount: 2, total: 2, results: [{ type: 'webhook', ok: true }, { type: 'webhook', ok: true }] };
  const statusWith = (delivery, opId) => makeStatus({
    targetsCount: 2,
    state: delivery ? { delivery, deliveryOpId: opId, deliveryOpIds: [opId] } : {},
  });
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(statusWith(null, null)));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: statusWith(null, null) }));
    if (req.url === '/daily-news/api/deliver') {
      ids.push(req.body.operationId);
      deliverCalls += 1;
      const delivery = deliverCalls === 1 ? partial : full;
      return Promise.resolve(jsonResponse({
        ok: true,
        result: { delivery, operationId: req.body.operationId },
        status: statusWith(delivery, ids[0]),
      }));
    }
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  assert.equal(ids.length, 1);
  assert.ok(pageText(h.tree).includes('部分投递失败'));
  assert.ok(pageText(h.tree).includes('已投递 (1/2)'));
  // The main button again must retry the failed target, not deliver to everyone again.
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  assert.equal(ids.length, 2);
  assert.equal(ids[1], ids[0], 'partial retry reuses the operation id');
  assert.ok(pageText(h.tree).includes('已投递 (2/2)'));
  assert.ok(!pageText(h.tree).includes('部分投递失败'));
  // After everything completed, a deliberate later redelivery may use a fresh id.
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  assert.equal(ids.length, 3);
  assert.notEqual(ids[2], ids[0]);
  h.unmount();
});

test('N-08: HTTP 5xx / gateway delivery responses are unconfirmed, not definite failures', async () => {
  const h = createUi();
  h.responder = (req) => {
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus({ targetsCount: 1 })));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus({ targetsCount: 1 }) }));
    if (req.url === '/daily-news/api/deliver') return Promise.resolve(jsonResponse({ ok: false, error: 'Bad Gateway' }, 502));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  const txt = pageText(h.tree);
  assert.ok(txt.includes('投递结果未确认'));
  assert.ok(!txt.includes('操作失败：'));
  assert.ok(buttonExact(h.tree, '按同一编号重试'));
  h.unmount();
});

test('date intent: a late date response cannot roll back an in-flight save', async () => {
  const h = createUi();
  const dates = ['2026-12-22', '2026-12-23'];
  const base = makeStatus({ dates });
  const archive = makeStatus({
    dates,
    config: { ...base.config, itemCount: 20 },
    digest: {
      ...base.digest,
      date: '2026-12-22',
      title: '速报 2026-12-22',
      markdown: '# 此刻热点速报 · 2026-12-22\n\n- 旧闻乙',
      fused: [{ rank: 1, title: '标题乙', url: 'https://example.com/b', source: '来源乙', focus: [] }],
    },
  });
  let configDef = null;
  let dateDef = null;
  h.responder = (req) => {
    if (req.url === '/daily-news/api/config') {
      configDef = deferred();
      return configDef.promise;
    }
    if (req.url.includes('date=2026-12-22')) {
      dateDef = deferred();
      return dateDef.promise;
    }
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();

  // Edit a setting and start the save; the POST is held by the test.
  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  const items = byId(h.tree, 'dn-items');
  items.props.onChange({ target: { value: '12' } });
  h.render();
  buttonExact(h.tree, '保存设置').props.onClick();
  await waitForRequest(h, (r) => r.url === '/daily-news/api/config');

  // While the save is in flight, the user opens an archive; its response carries the
  // old server config and must not touch the edit or the saved baseline.
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  await waitForRequest(h, (r) => r.url.includes('date=2026-12-22'));
  dateDef.resolve(jsonResponse(archive));
  await h.settle();
  assert.equal(String(byId(h.tree, 'dn-items').props.value), '12', 'the edit survives the stale archive response');
  assert.ok(pageText(h.tree).includes('标题乙'), 'the requested archive body is committed');

  // The save completes with the new config; the draft ends up clean and saved.
  configDef.resolve(jsonResponse({ ok: true, config: { ...base.config, itemCount: 12 }, status: base }));
  await h.settle();
  assert.ok(pageText(h.tree).includes('设置已保存'));
  assert.ok(!byId(h.tree, 'dn-items'), 'a completed save closes the settings panel');
  assert.equal(h.effectErrors.length, 0);
  h.unmount();
});

test('deliver: the viewed digest date is sent, and a foreign partial id is never reused', async () => {
  const h = createUi();
  const dates = ['2026-12-22', '2026-12-23'];
  const todayKey = `${'2026-12-23'}|${makeStatus().digest.generatedAt}|${makeStatus().digest.markdown.length}`;
  const partial = { ok: true, okCount: 1, total: 2, results: [{ type: 'webhook', ok: true }, { type: 'webhook', ok: false, error: 'B down' }] };
  const stateOf = () => ({
    delivery: partial,
    deliveryOpId: 'opA000000000001',
    deliveryOpIds: ['opA000000000001'],
    deliveryDate: '2026-12-23',
    deliveryDigestKey: todayKey,
  });
  const archive = makeStatus({
    dates,
    state: stateOf(),
    digest: {
      ...makeStatus().digest,
      date: '2026-12-22',
      title: '速报 2026-12-22',
      markdown: '# 此刻热点速报 · 2026-12-22\n\n- 旧闻乙',
      fused: [{ rank: 1, title: '标题乙', url: 'https://example.com/b', source: '来源乙', focus: [] }],
    },
  });
  const deliverBodies = [];
  h.responder = (req) => {
    if (req.url === '/daily-news/api/deliver') {
      deliverBodies.push(req.body);
      return Promise.resolve(jsonResponse({ ok: true, result: { delivery: partial, operationId: req.body.operationId, date: req.body.date }, status: makeStatus({ dates, state: stateOf() }) }));
    }
    if (req.url.includes('date=2026-12-22')) return Promise.resolve(jsonResponse(archive));
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(makeStatus({ dates, state: stateOf() })));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: makeStatus({ dates, state: stateOf() }) }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();

  // Viewing today: the partial delivery belongs to this digest, so the main button
  // resumes with the recorded id and sends today's date.
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  assert.equal(deliverBodies.length, 1);
  assert.equal(deliverBodies[0].operationId, 'opA000000000001');
  assert.equal(deliverBodies[0].date, '2026-12-23');

  // Viewing yesterday's archive: the recorded id belongs to another digest, so a fresh
  // id is minted and the archive date is what reaches the host.
  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  await h.settle();
  buttonExact(h.tree, '重新投递').props.onClick();
  h.render();
  await h.settle();
  assert.equal(deliverBodies.length, 2);
  assert.notEqual(deliverBodies[1].operationId, 'opA000000000001');
  assert.equal(deliverBodies[1].date, '2026-12-22');
  assert.equal(h.effectErrors.length, 0);
  h.unmount();
});

test('purge: an in-flight archive read is aborted and cannot restore a deleted digest', async () => {
  const h = createUi();
  const dates = ['2026-12-22', '2026-12-23'];
  const base = makeStatus({ dates });
  const archive = makeStatus({
    dates,
    digest: {
      ...base.digest,
      date: '2026-12-22',
      title: '速报 2026-12-22',
      markdown: '# 此刻热点速报 · 2026-12-22\n\n- 已删',
      fused: [{ rank: 1, title: '已删归档标题', url: 'https://example.com/old', source: '旧', focus: [] }],
    },
  });
  let dateDef = null;
  let purgeDef = null;
  const afterPurge = makeStatus({ dates: ['2026-12-23'], digest: base.digest });
  h.responder = (req) => {
    if (req.url.includes('date=2026-12-22')) {
      dateDef = deferred();
      return dateDef.promise;
    }
    if (req.url === '/daily-news/api/purge') {
      purgeDef = deferred();
      return purgeDef.promise;
    }
    if (req.url.startsWith('/daily-news/api/status')) return Promise.resolve(jsonResponse(base));
    if (req.url === '/daily-news/api/run') return Promise.resolve(jsonResponse({ ok: true, result: {}, status: base }));
    return Promise.reject(new Error('unexpected ' + req.url));
  };
  h.render();
  await h.settle();

  byClass(h.tree, 'dn-date-select').props.onChange({ target: { value: '2026-12-22' } });
  h.render();
  const dateReq = await waitForRequest(h, (r) => r.url.includes('date=2026-12-22'));
  assert.ok(dateReq);

  buttonExact(h.tree, '设置').props.onClick();
  h.render();
  buttonExact(h.tree, '清除历史新闻').props.onClick();
  h.render();
  const dialog = hosts(h.tree, (n) => n.props && n.props.role === 'alertdialog')[0];
  assert.ok(dialog);
  buttonExact(dialog, '确认清除历史').props.onClick();
  h.render();
  assert.equal(dateReq.signal.aborted, true, 'purge aborts the older archive read');

  purgeDef.resolve(jsonResponse({ ok: true, result: { removed: ['2026-12-22'] }, status: afterPurge }));
  await h.settle();
  // Even if the server had produced the old response, the read was aborted: the fetch
  // wrapper has already settled as rejected, so a late responder value cannot land.
  dateDef.resolve(jsonResponse(archive));
  await h.settle();
  const text = pageText(h.tree);
  assert.ok(!text.includes('已删归档标题'));
  assert.ok(!text.includes('速报 2026-12-22'));
  const h1 = textOf(hosts(h.tree, (n) => n.type === 'h1')[0]);
  assert.ok(h1.includes('2026-12-23'));
  assert.equal(h.effectErrors.length, 0);
  h.unmount();
});
