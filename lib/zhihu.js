/** Optional Zhihu official search source (needs a per-user Access Secret). */
import { dateKeyOf } from './config.js';

export function zhihuSecretOf(cfg) {
  return String((cfg && cfg.zhihuSecret) || process.env.ZHIHU_ACCESS_SECRET || '').trim();
}

function clean(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

async function searchOnce(cfg, secret, query, count) {
  const url = `${cfg.zhihuBaseUrl}/api/v1/content/zhihu_search?${new URLSearchParams({
    Query: query,
    Count: String(count),
  })}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
        'X-Request-Timestamp': String(Math.floor(Date.now() / 1000)),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) throw new Error('知乎认证失败（请检查 Access Secret）');
      if (res.status === 429) throw new Error('知乎接口限流');
      throw new Error(`知乎接口 HTTP ${res.status}`);
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error('知乎接口返回不是合法 JSON');
    }
    if (payload.Code !== 0) {
      throw new Error(clean(payload.Message || `知乎接口返回 Code ${payload.Code}`));
    }
    const items = payload.Data && Array.isArray(payload.Data.Items) ? payload.Data.Items : [];
    return items;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('知乎接口请求超时');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Query the Zhihu open API for a few configured queries, keep only items edited/created
 * in the target timezone's "today", and map them to the common item shape.
 */
export async function fetchZhihuSearch(cfg, todayKey) {
  const secret = zhihuSecretOf(cfg);
  if (!secret) return { skipped: true, items: [], error: '未配置知乎 Access Secret（可选增强）' };

  const perQuery = Math.min(10, Math.max(1, Math.ceil(cfg.zhihuCount / Math.max(1, cfg.zhihuQueries.length))));
  const items = [];
  const seen = new Set();
  const errors = [];
  for (let i = 0; i < cfg.zhihuQueries.length; i++) {
    const query = cfg.zhihuQueries[i];
    try {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 300));
      const rows = await searchOnce(cfg, secret, query, perQuery);
      for (const row of rows) {
        const title = clean(row && row.Title);
        if (!title || seen.has(title)) continue;
        const stamp = Number(row.EditTime || row.CreateTime || 0);
        if (!stamp || dateKeyOf(new Date(stamp * 1000), cfg) !== todayKey) continue;
        seen.add(title);
        items.push({
          title,
          url: clean(row.Url),
          hot: `赞${Number(row.VoteUpCount) || 0} · 评${Number(row.CommentCount) || 0}`,
          desc: clean(row.ContentText).slice(0, 160),
        });
      }
    } catch (e) {
      errors.push(clean(e && e.message ? e.message : e));
    }
  }
  if (items.length) return { ok: true, items: items.slice(0, cfg.zhihuCount) };
  if (errors.length) return { ok: false, items: [], error: errors[0] };
  return { ok: true, items: [], note: '今天没有匹配的知乎搜索结果' };
}
