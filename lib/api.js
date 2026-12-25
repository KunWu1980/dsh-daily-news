/** Same-origin HTTP API for the sidebar panel: /daily-news/api/*. */
const BASE = '/daily-news/api';

function json(res, status, value) {
  if (res.headersSent) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(value));
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    if (req.method !== 'POST') {
      reject(Object.assign(new Error('method not allowed'), { status: 405 }));
      return;
    }
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) {
      reject(Object.assign(new Error('content-type must be application/json'), { status: 415 }));
      return;
    }
    const origin = req.headers.origin;
    if (origin && origin.replace(/^https?:\/\//, '') !== req.headers.host) {
      reject(Object.assign(new Error('cross-origin request rejected'), { status: 403 }));
      return;
    }
    let size = 0;
    let settled = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBytes) {
        settled = true;
        reject(Object.assign(new Error('request body too large'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const value = text ? JSON.parse(text) : {};
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('body must be an object');
        resolve(value);
      } catch (e) {
        reject(Object.assign(e, { status: 400 }));
      }
    });
    req.on('error', (e) => {
      if (!settled) {
        settled = true;
        reject(e);
      }
    });
  });
}

export function registerApi(ctx, deps) {
  const { getStatusPayload, runNow, redeliver, updateConfig, purgeHistory } = deps;
  const handler = async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const sub = url.pathname.slice(BASE.length).replace(/\/+$/, '');
      if (req.method === 'GET' && (sub === '/status' || sub === '')) {
        const date = url.searchParams.get('date') || '';
        json(res, 200, { ok: true, ...getStatusPayload(date) });
        return;
      }
      if (req.method === 'POST' && sub === '/run') {
        const body = await readJsonBody(req);
        const result = await runNow(body.force ? 'redo' : 'run', {
          force: !!body.force,
          silent: body.silent !== false,
        });
        const ok = result.ok !== false && !result.error;
        json(res, 200, {
          ok,
          error: ok ? undefined : result.error || '生成失败',
          result,
          status: getStatusPayload(result.date || ''),
        });
        return;
      }
      if (req.method === 'POST' && sub === '/config') {
        const body = await readJsonBody(req);
        const config = await updateConfig(body);
        json(res, 200, { ok: true, config, status: getStatusPayload('') });
        return;
      }
      if (req.method === 'POST' && sub === '/deliver') {
        const body = await readJsonBody(req);
        const result = await redeliver({ operationId: body.operationId, date: typeof body.date === 'string' ? body.date : '' });
        const ok = !!result.ok;
        json(res, 200, {
          ok,
          error: ok ? undefined : result.error || '投递失败（所有渠道均未成功）',
          result,
          status: getStatusPayload(''),
        });
        return;
      }
      if (req.method === 'POST' && sub === '/purge') {
        const body = await readJsonBody(req);
        if (typeof purgeHistory !== 'function') {
          json(res, 501, { ok: false, error: '清除历史不可用' });
          return;
        }
        const result = await purgeHistory({ keepToday: body.keepToday !== false });
        json(res, result.ok ? 200 : 500, {
          ok: !!result.ok,
          error: result.ok ? undefined : result.error,
          result,
          status: getStatusPayload(''),
        });
        return;
      }
      json(res, 404, { ok: false, error: 'not found' });
    } catch (e) {
      const status = Number(e && e.status) || 500;
      json(res, status, { ok: false, error: String(e && e.message ? e.message : e) });
    }
  };
  const route = { kind: 'prefix', path: BASE, handler };
  // webServer is optional (absent in headless profiles): wait for it lazily.
  try {
    if (typeof ctx.inject === 'function') {
      return ctx.inject(['webServer'], (hostCtx) =>
        hostCtx.effect(() => hostCtx.webServer.register(route)),
      );
    }
    if (typeof ctx.webServer?.register === 'function') return ctx.webServer.register(route);
  } catch (e) {
    try { console.error('[daily-news] api registration failed', e); } catch { /* ignore */ }
  }
  return null;
}
