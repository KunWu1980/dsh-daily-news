/** Optional outbound delivery: generic webhook, ServerChan and Bark. */
const UA = 'dsh-daily-news/0.1 (DeepSeek Harness plugin)';

async function post(url, { headers = {}, body, timeoutMs = 15000, method = 'POST' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: { 'User-Agent': UA, ...headers },
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return text;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('投递超时');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function deliverTarget(target, digest) {
  const title = `此刻热点速报 · ${digest.date}`;
  const markdown = digest.markdown || '';
  try {
    if (target.type === 'webhook') {
      if (!target.url) throw new Error('缺少 webhook 地址');
      await post(target.url, {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, date: digest.date, markdown, content: markdown }),
      });
    } else if (target.type === 'serverchan') {
      const url = target.url || (target.key ? `https://sctapi.ftqq.com/${encodeURIComponent(target.key)}.send` : '');
      if (!url) throw new Error('缺少 Server酱 sendkey');
      const form = new URLSearchParams({ title, desp: markdown });
      await post(url, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
    } else if (target.type === 'bark') {
      const server = (target.server || 'https://api.day.app').replace(/\/+$/, '');
      const url = target.url || (target.key ? `${server}/${encodeURIComponent(target.key)}` : '');
      if (!url) throw new Error('缺少 Bark key');
      await post(url, {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body: markdown, group: '此刻热点' }),
      });
    } else {
      throw new Error(`不支持的投递类型：${target.type}`);
    }
    return { type: target.type, ok: true };
  } catch (e) {
    let message = String(e && e.message ? e.message : e);
    // Error messages can embed the target URL/key; never echo those back through status/panel.
    for (const secret of [target.url, target.key, target.server]) {
      if (typeof secret === 'string' && secret.length >= 6) message = message.split(secret).join('***');
    }
    return { type: target.type, ok: false, error: message.slice(0, 200) };
  }
}

export async function deliverAll(targets, digest) {
  const list = Array.isArray(targets) ? targets : [];
  const results = [];
  for (const target of list) results.push(await deliverTarget(target, digest));
  const okCount = results.filter((r) => r.ok).length;
  return { ok: list.length === 0 || okCount > 0, okCount, total: list.length, results };
}
