window.__ModuleLoader__.load({
  id: 'dsh-daily-news',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const PANEL = 'daily-news';
    const API = '/daily-news/api';

    const DICT_ZH = {
      panelTitle: '此刻热点',
      refresh: '刷新新闻',
      redeliver: '重投',
      settings: '设置',
      save: '保存设置',
      saved: '设置已保存',
      loading: '加载中…',
      generating: '正在刷新新闻…',
      done: '速报已生成',
      delivered: '已重投',
      empty: '还没有速报，正在为你刷新…',
      history: '日期',
      nextRun: '下次自动生成',
      lastRun: '上次生成',
      sourceHealth: '源状态',
      retry: '重试',
      saving: '保存中…',
      delivering: '重投中…',
      noTargets: '未配置投递渠道（可在 panel-config.json 的 targets 添加）',
    enabledLabel: '启用每日定时',
    worldEnabledLabel: '抓取国际媒体（BBC/NPR/France 24 等）',
    worldTranslationLabel: '国际标题自动翻成中文',
      paused: '已暂停',
      lastFailed: '上次生成失败',
      deliverPartial: '部分投递失败',
      timeLabel: '每日生成时间（HH:MM）',
      itemsLabel: '热榜条数（3–30）',
      newsLabel: '要闻条数（0–15）',
      sourcesLabel: '启用源',
      zhihuLabel: '知乎 Access Secret（可选增强）',
      zhihuHint: '默认源免密钥开箱即用。填写后追加知乎官方搜索；需自行到 ',
      zhihuHint2: ' 实名认证并申请。留空表示保持不变。',
      zhihuSet: '已配置（输入新值可替换）',
      zhihuEnv: '已通过环境变量 ZHIHU_ACCESS_SECRET 配置',
      noSecret: '',
      failed: '操作失败：',
      needSource: '至少选择一个新闻源',
      src_60s: '每日60秒',
      src_zhihu: '知乎热榜',
      src_baidu: '百度热搜',
      src_weibo: '微博热搜',
      src_toutiao: '今日头条',
      src_douyin: '抖音热榜',
      pillOk: '正常',
      pillWarn: '缓存',
      pillErr: '失败',
      ticker: '即时快讯',
      topStories: '今日头条',
      hotList: '热榜速览',
      boardView: '大屏视图',
      mdView: '文稿视图',
      rank: '排名',
      source: '来源',
      pauseTicker: '暂停滚动',
      playTicker: '继续滚动',
      tickerEmpty: '暂无快讯，正在刷新…',
      headlines: '今日要闻',
      worldView: '国际媒体',
      fusedNote: '国内热榜 + 国际媒体 + 每日要闻，按关注词与热度排序',
    worldHealth: '国际源',
      fusedCount: '共',
      focusBadge: '关注',
      focusLabel: '关注话题（逗号或换行分隔，命中优先）',
      focusHint: '例：G20、珠海航展、俄乌冲突、阿拉伯半岛',
      worldSourcesLabel: '国际媒体源',
      worldAllHint: '当前使用全部 21 家（取消勾选可收窄）',
      selectAll: '全选',
      clearAll: '清空',
      fontLabel: '字体',
      fontAuto: '跟随界面',
      fontSans: '无衬线（黑体）',
      fontSerif: '衬线（宋体）',
      fontMono: '等宽',
      fontSizeLabel: '字号',
      purge: '清除历史新闻',
      purgeHint: '删除除今天以外的历史速报记录',
      purgeConfirm: '将删除除今天以外的全部历史速报记录，确定继续？',
      purged: '已清除历史记录：',
      worldEmpty: '暂无国际新闻（源不可达或已过滤旧闻），可稍后刷新重试。',
      worldTranslated: '已自动翻译',
      worldOriginal: '原文标题',
    worldSources: '国际源状态',
    worldNoTranslation: '翻译服务暂不可达，先显示英文原标题；下次刷新会自动重试。',
    worldFailed: '国际新闻拉取失败：',
      refreshed: '已刷新最新新闻',
      refreshFailed: '刷新失败：',
    };
    const DICT_EN = {
      panelTitle: 'Current hotspots',
      refresh: 'Refresh news',
      redeliver: 'Re-deliver',
      settings: 'Settings',
      save: 'Save settings',
      saved: 'Settings saved',
      loading: 'Loading…',
      generating: 'Refreshing news…',
      done: 'Digest generated',
      delivered: 'Delivered',
      empty: 'No digest yet. Refreshing now…',
      history: 'Date',
      nextRun: 'Next automatic run',
      lastRun: 'Last run',
      sourceHealth: 'Sources',
      retry: 'Retry',
      saving: 'Saving…',
      delivering: 'Delivering…',
      noTargets: 'No delivery targets configured (add targets in panel-config.json)',
    enabledLabel: 'Enable daily schedule',
    worldEnabledLabel: 'Fetch world media (BBC, NPR, France 24, ...)',
    worldTranslationLabel: 'Translate world headlines into Chinese',
      paused: 'Paused',
      lastFailed: 'Last generation failed',
      deliverPartial: 'Some deliveries failed',
      timeLabel: 'Daily run time (HH:MM)',
      itemsLabel: 'Hot-list items (3–30)',
      newsLabel: 'Brief news items (0–15)',
      sourcesLabel: 'Enabled sources',
      zhihuLabel: 'Zhihu Access Secret (optional)',
      zhihuHint: 'Default sources need no key. Adding a secret enables the official Zhihu search API; request one after real-name verification at ',
      zhihuHint2: '. Leave blank to keep the current value.',
      zhihuSet: 'Configured (enter a new value to replace)',
      zhihuEnv: 'Configured via the ZHIHU_ACCESS_SECRET environment variable',
      noSecret: '',
      failed: 'Action failed: ',
      needSource: 'Select at least one source',
      src_60s: '60s brief',
      src_zhihu: 'Zhihu hot list',
      src_baidu: 'Baidu hot search',
      src_weibo: 'Weibo hot search',
      src_toutiao: 'Toutiao',
      src_douyin: 'Douyin hot list',
      pillOk: 'ok',
      pillWarn: 'cached',
      pillErr: 'failed',
      ticker: 'Breaking',
      topStories: 'Top stories',
      hotList: 'Hot list',
      boardView: 'Board view',
      mdView: 'Markdown view',
      rank: 'Rank',
      source: 'Source',
      pauseTicker: 'Pause ticker',
      playTicker: 'Resume ticker',
      tickerEmpty: 'No breaking news yet. Refreshing now…',
      headlines: 'Headlines',
      worldView: 'World media',
      fusedNote: 'Chinese hot lists + world media + daily brief, ranked by watch topics and heat',
    worldHealth: 'World feeds',
      fusedCount: 'items',
      focusBadge: 'Watch',
      focusLabel: 'Watch topics (comma or newline separated)',
      focusHint: 'e.g. G20, Zhuhai airshow, Ukraine, Arabian Peninsula',
      worldSourcesLabel: 'World media sources',
      worldAllHint: 'All 21 publishers are in use (uncheck to narrow)',
      selectAll: 'Select all',
      clearAll: 'Clear',
      fontLabel: 'Font',
      fontAuto: 'Follow UI',
      fontSans: 'Sans serif',
      fontSerif: 'Serif',
      fontMono: 'Monospace',
      fontSizeLabel: 'Size',
      purge: 'Clear history',
      purgeHint: 'Delete archived digests except today',
      purgeConfirm: 'Delete every archived digest except today?',
      purged: 'History cleared:',
      worldEmpty: 'No world news available (sources unreachable or all stories too old). Try refreshing later.',
      worldTranslated: 'Auto-translated',
      worldOriginal: 'Original',
    worldSources: 'World sources',
    worldNoTranslation: 'Translation is unreachable right now, so original English titles are shown. It retries on the next refresh.',
    worldFailed: 'World news request failed: ',
      refreshed: 'Latest news refreshed',
      refreshFailed: 'Refresh failed: ',
    };
    const SOURCES = ['60s', 'zhihu', 'baidu', 'weibo', 'toutiao', 'douyin'];
    // Keep in sync with FONT_FAMILIES in lib/config.js.
    const FONT_FAMILIES = {
      auto: '',
      sans: 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
      serif: 'Georgia, "Songti SC", "SimSun", "Noto Serif SC", serif',
      mono: 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace',
    };
    // Mirrors lib/world.js WORLD_FEEDS: the panel only needs id + label.
    const WORLD_SOURCES = [
      ['bbc', 'BBC World'], ['guardian', 'Guardian World'], ['npr', 'NPR News'],
      ['nprworld', 'NPR World'], ['france24', 'France 24'], ['dw', 'DW News'],
      ['euronews', 'Euronews'], ['cbc', 'CBC World'], ['abc', 'ABC News'],
      ['cbs', 'CBS News'], ['nbc', 'NBC News'], ['nyt', 'NYT World'],
      ['wapo', 'Washington Post'], ['wsj', 'WSJ World'], ['lemonde', 'Le Monde'],
      ['independent', 'The Independent'], ['unnews', 'UN News'], ['koreaherald', 'Korea Herald'],
      ['cnbc', 'CNBC World'], ['reuters', 'Reuters World'], ['ap', 'AP World'],
    ];

    function getLocaleService(ctx) {
      try {
        if (ctx && typeof ctx.get === 'function') return ctx.get('locale');
        return ctx && ctx.locale;
      } catch {
        return null;
      }
    }

    function makeTranslator(ctx) {
      const locale = getLocaleService(ctx);
      let bound = null;
      if (locale) {
        try {
          const d1 = locale.register(PANEL, 'zh', DICT_ZH);
          const d2 = locale.register(PANEL, 'en', DICT_EN);
          bound = locale.bind(PANEL);
          if (ctx && typeof ctx.effect === 'function') {
            ctx.effect(() => () => {
              try { d1 && d1(); } catch { /* ignore */ }
              try { d2 && d2(); } catch { /* ignore */ }
            });
          }
        } catch {
          bound = null;
        }
      }
      const t = (key, params) => {
        if (bound) {
          try {
            return bound(key, params);
          } catch { /* fall through */ }
        }
        let lang = 'zh';
        try {
          if (locale) lang = locale.getLocale().active || 'zh';
        } catch { /* ignore */ }
        const dict = /^en/i.test(lang) ? DICT_EN : DICT_ZH;
        let value = dict[key] != null ? dict[key] : DICT_ZH[key] != null ? DICT_ZH[key] : key;
        if (params && typeof value === 'string') {
          value = value.replace(/\{(\w+)\}/g, (_, k) => (params[k] != null ? String(params[k]) : ''));
        }
        return value;
      };
      return { t, locale };
    }

    const REQUEST_TIMEOUT_MS = 120000;

    function apiGet(path) {
      return fetch(API + path, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }).then(async (res) => {
        let payload = null;
        try { payload = await res.json(); } catch { payload = null; }
        if (!res.ok || !payload || payload.ok === false) {
          throw new Error((payload && payload.error) || `HTTP ${res.status}`);
        }
        return payload;
      });
    }

    function apiPost(path, body) {
      return fetch(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body || {}),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }).then(async (res) => {
        let payload = null;
        try { payload = await res.json(); } catch { payload = null; }
        if (!res.ok || !payload || payload.ok === false) {
          throw new Error((payload && payload.error) || `HTTP ${res.status}`);
        }
        return payload;
      });
    }

    function fmtTime(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }

    function inline(text) {
      const out = [];
      const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
      let last = 0;
      let match;
      let key = 0;
      while ((match = re.exec(text))) {
        if (match.index > last) out.push(text.slice(last, match.index));
        out.push(h('a', { key: `lnk${key++}`, href: match[2], target: '_blank', rel: 'noreferrer' }, match[1]));
        last = re.lastIndex;
      }
      if (last < text.length) out.push(text.slice(last));
      return out;
    }

    function renderMarkdown(markdown) {
      const lines = String(markdown || '').split(/\r?\n/);
      const nodes = [];
      let i = 0;
      let key = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }
        if (/^#\s+/.test(line)) {
          nodes.push(h('h1', { key: key++, className: 'dn-md-h1' }, inline(line.replace(/^#\s+/, ''))));
          i++;
          continue;
        }
        if (/^##\s+/.test(line)) {
          nodes.push(h('h2', { key: key++, className: 'dn-md-h2' }, inline(line.replace(/^##\s+/, ''))));
          i++;
          continue;
        }
        if (/^>\s?/.test(line)) {
          nodes.push(h('blockquote', { key: key++, className: 'dn-md-quote' }, inline(line.replace(/^>\s?/, ''))));
          i++;
          continue;
        }
        if (/^---+\s*$/.test(line)) {
          nodes.push(h('hr', { key: key++, className: 'dn-md-hr' }));
          i++;
          continue;
        }
        if (/^-\s+/.test(line)) {
          const items = [];
          while (i < lines.length && /^-\s+/.test(lines[i])) {
            items.push(h('li', { key: `uli${i}` }, inline(lines[i].replace(/^-\s+/, ''))));
            i++;
          }
          nodes.push(h('ul', { key: key++, className: 'dn-md-list' }, items));
          continue;
        }
        if (/^\d+\.\s+/.test(line)) {
          const items = [];
          while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
            items.push(h('li', { key: `oli${i}` }, inline(lines[i].replace(/^\d+\.\s+/, ''))));
            i++;
          }
          nodes.push(h('ol', { key: key++, className: 'dn-md-list' }, items));
          continue;
        }
        nodes.push(h('p', { key: key++, className: 'dn-md-p' }, inline(line)));
        i++;
      }
      return nodes;
    }

    function Ticker({ news, items, t }) {
      const [paused, setPaused] = React.useState(false);
      const rows = [];
      if (Array.isArray(items)) {
        items.slice(0, 20).forEach((item, i) => {
          if (item && item.title) rows.push({ key: `i${i}`, text: item.title, url: item.url || '', num: item.rank || i + 1 });
        });
      }
      if (!rows.length && Array.isArray(news)) {
        news.forEach((text, i) => {
          if (text) rows.push({ key: `n${i}`, text, url: '', num: i + 1 });
        });
      }
      if (!rows.length) {
        return h('div', { className: 'dn-ticker' },
          h('div', { className: 'dn-ticker-tag' },
            h('span', { className: 'dn-ticker-live', 'aria-hidden': true }), t('ticker')),
          h('div', { className: 'dn-ticker-viewport' },
            h('span', { className: 'dn-ticker-empty' }, t('tickerEmpty'))));
      }
      // Fixed duration made long lists scroll too fast. Scale with the number of rows
      // (~6s per item) so each headline stays readable at the current font size.
      const duration = Math.max(40, rows.length * 6);
      const doubled = rows.concat(rows.map((r) => ({ ...r, key: `${r.key}-dup` })));
      const track = h('div', { className: 'dn-ticker-track', style: { animationDuration: duration + 's' } },
        doubled.map((row) => h('span', { key: row.key, className: 'dn-ticker-item' },
          h('span', { className: 'dn-ticker-num' }, String(row.num).padStart(2, '0')),
          row.url
            ? h('a', { href: row.url, target: '_blank', rel: 'noreferrer' }, row.text)
            : h('span', null, row.text))));
      return h('div', { className: 'dn-ticker' + (paused ? ' dn-paused' : '') },
        h('div', { className: 'dn-ticker-tag' },
          h('span', { className: 'dn-ticker-live', 'aria-hidden': true }), t('ticker')),
        h('div', { className: 'dn-ticker-viewport' }, track),
        h('button', {
          className: 'dn-ticker-pause',
          title: paused ? t('playTicker') : t('pauseTicker'),
          'aria-label': paused ? t('playTicker') : t('pauseTicker'),
          onClick: () => setPaused((v) => !v),
        }, paused ? '▶' : '❚❚'));
    }

    // A title that stays on one line: ellipsis by default, scrolls (marquee) only while the
    // row is hovered, so long headlines are readable without wrapping or stealing vertical space.
    function MarqueeTitle({ text, url, lang }) {
      const ref = React.useRef(null);
      const [shift, setShift] = React.useState(0);
      React.useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const measure = () => {
          const overflow = el.scrollWidth - el.clientWidth;
          setShift(overflow > 2 ? Math.round(overflow) : 0);
        };
        measure();
        // Container width changes with the window; remeasure instead of animating a stale gap.
        if (typeof ResizeObserver === 'function') {
          const ro = new ResizeObserver(measure);
          ro.observe(el);
          return () => ro.disconnect();
        }
        return undefined;
      }, [text]);
      const duration = Math.max(6, Math.min(22, Math.round(shift / 45) + 6));
      const style = { '--dn-shift': '-' + shift + 'px', '--dn-dur': duration + 's' };
      const safeUrl = typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
      const common = { ref, className: 'dn-fused-title', title: text, style };
      const label = { lang: lang || undefined };
      return h('div', { className: 'dn-fused-titlewrap' },
        safeUrl
          ? h('a', { ...common, ...label, href: safeUrl, target: '_blank', rel: 'noreferrer' }, text)
          : h('span', { ...common, ...label }, text));
    }

    function FusedBoard({ digest, t }) {
      let fused = Array.isArray(digest.fused) ? digest.fused : [];
      // Digests written before the fused feed existed still carry the raw lists.
      if (!fused.length && (Array.isArray(digest.items) || Array.isArray(digest.news))) {
        fused = [
          ...(Array.isArray(digest.items) ? digest.items : []).map((item) => ({
            rank: item.rank, title: item.title, url: item.url, source: item.source,
            hot: item.hot, publishedAt: item.publishedAt, kind: 'hot', focus: [],
          })),
          ...(Array.isArray(digest.news) ? digest.news : []).map((text) => ({
            title: String(text || ''), url: '', source: '每日60秒', kind: 'brief', focus: [],
          })),
        ].filter((item) => item.title).map((item, i) => ({ ...item, rank: item.rank || i + 1 }));
      }
      if (!fused.length) return h('div', { className: 'dn-paper dn-muted' }, t('empty'));
      const worldHealth = digest.world && Array.isArray(digest.world.health) ? digest.world.health : [];
      const worldOk = worldHealth.filter((item) => item && item.ok).length;
      const rows = fused.map((item, i) => {
        const meta = [
          item.source,
          item.hot ? '🔥 ' + item.hot : '',
          item.publishedAt ? fmtTime(item.publishedAt) : '',
        ].filter(Boolean).join(' · ');
        const focus = Array.isArray(item.focus) && item.focus.length
          ? h('span', { className: 'dn-focus-badge', key: 'f' }, t('focusBadge') + ' ' + item.focus.join('、'))
          : null;
        return h('div', {
          key: i,
          className: 'dn-fused-row' + (focus ? ' dn-focused' : ''),
          role: 'listitem',
        },
          h('span', {
            className: 'dn-fused-rank',
            'aria-label': t('rank') + ' ' + item.rank,
          }, String(item.rank || i + 1).padStart(2, '0')),
          h('div', { className: 'dn-fused-body' },
            h('div', { className: 'dn-fused-head' },
              focus,
              h(MarqueeTitle, { text: item.title, url: item.url, lang: item.lang })),
            item.subtitle ? h('div', { className: 'dn-fused-sub', lang: 'en' }, item.subtitle) : null,
            meta ? h('div', { className: 'dn-fused-meta' }, meta) : null));
      });
      const translationNote = digest.world && digest.world.translationNote;
      const untranslated = translationNote === 'quota-guard' || translationNote === 'translate-failed';
      return h('div', { className: 'dn-fused-wrap' },
        h('div', { className: 'dn-fused-note' },
          t('fusedNote') + ' · ' + t('fusedCount') + ' ' + fused.length,
          worldHealth.length ? ' · ' + t('worldHealth') + ' ' + worldOk + '/' + worldHealth.length : null,
          untranslated ? h('span', { className: 'dn-fused-hint' }, ' · ' + t('worldNoTranslation')) : null),
        h('div', { className: 'dn-fused', role: 'list' }, rows));
    }

    const CSS = `
 /* Fixed viewport: the page itself never scrolls; each column scrolls internally.
    Font sizes have a readable floor and only grow on taller screens — no shrinking
    below the floor, so every user can read the text regardless of window size. */
 .dn-root,.dn-root *{box-sizing:border-box}
 .dn-root{height:100%;min-height:0;max-height:100%;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:calc(var(--dn-fs,14px)*1);line-height:1.5}
 .dn-wrap{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden;max-width:1080px;width:100%;min-width:0;margin:0 auto;padding:14px 20px 14px}
 .dn-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex:none;padding-bottom:10px;border-bottom:2px solid var(--dsw-alias-brand-primary)}
 .dn-title{margin:0;font-size:clamp(20px,2.6vh,28px);font-weight:800;letter-spacing:2px;line-height:1.1;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
 .dn-title .dn-slash{color:var(--dsw-alias-brand-primary)}
 .dn-date{color:var(--dsw-alias-label-secondary);font-size:calc(var(--dn-fs,14px)*0.8571);font-weight:500;letter-spacing:.4px;white-space:nowrap}
 .dn-actions{display:flex;gap:8px;flex-wrap:wrap}
 .dn-btn{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 12px;font-size:calc(var(--dn-fs,14px)*0.9286);cursor:pointer;font-family:inherit}
 .dn-btn:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary)}
 .dn-btn:disabled{opacity:.55;cursor:default}
 .dn-btn.dn-primary{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
 .dn-btn.dn-active{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-brand-primary)}
 .dn-actions-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;overflow:hidden}
 .dn-actions-seg .dn-btn{border:0;border-radius:0}
 .dn-actions-seg .dn-btn+.dn-btn{border-left:1px solid var(--dsw-alias-border-l2)}
 .dn-ticker{display:flex;align-items:center;gap:0;height:38px;margin-top:10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1);flex:none}
 .dn-ticker-tag{flex:none;display:flex;align-items:center;gap:7px;height:100%;padding:0 14px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:800;font-size:calc(var(--dn-fs,14px)*0.9286);letter-spacing:1px;white-space:nowrap}
 .dn-ticker-live{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-bg-base);animation:dn-blink 1.2s infinite}
 @keyframes dn-blink{0%,100%{opacity:1}50%{opacity:.25}}
 .dn-ticker-viewport{flex:1;min-width:0;overflow:hidden;height:100%;display:flex;align-items:center}
 .dn-ticker-track{display:inline-flex;align-items:center;white-space:nowrap;will-change:transform;animation:dn-scroll 38s linear infinite}
 .dn-ticker:hover .dn-ticker-track,.dn-ticker:focus-within .dn-ticker-track,.dn-ticker.dn-paused .dn-ticker-track{animation-play-state:paused}
 @keyframes dn-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
 .dn-ticker-item{display:inline-flex;align-items:center;gap:10px;padding:0 26px;font-size:calc(var(--dn-fs,14px)*1.0714);border-right:1px solid var(--dsw-alias-border-l1)}
 .dn-ticker-item a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-ticker-item a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-ticker-num{color:var(--dsw-alias-brand-primary);font-weight:700;font-variant-numeric:tabular-nums}
 .dn-ticker-pause{flex:none;width:34px;height:100%;border:0;border-left:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:calc(var(--dn-fs,14px)*1)}
 .dn-ticker-empty{padding:0 16px;color:var(--dsw-alias-label-secondary);font-size:calc(var(--dn-fs,14px)*0.9286)}
 .dn-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;flex:none;margin:10px 0 8px}
 .dn-row{display:flex;align-items:center;gap:8px;font-size:calc(var(--dn-fs,14px)*0.9286);flex-wrap:wrap}
 .dn-select{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:4px 8px;font-size:calc(var(--dn-fs,14px)*0.9286);font-family:inherit}
 .dn-chips{display:flex;gap:6px;flex-wrap:wrap}
 .dn-chip{display:inline-flex;align-items:center;gap:5px;font-size:calc(var(--dn-fs,14px)*0.8571);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:999px;padding:2px 9px}
 .dn-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary);flex:none}
 .dn-dot.ok{background:var(--dsw-alias-state-success-primary)}
 .dn-dot.warn{background:var(--dsw-alias-state-warn-primary)}
 .dn-dot.err{background:var(--dsw-alias-state-error-primary)}
 .dn-paper{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:22px 26px;overflow-wrap:anywhere;word-break:break-word;min-width:0;flex:1;min-height:0;overflow:auto}
 .dn-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;flex:1;min-height:0;align-items:stretch}
.dn-lead{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:16px 18px;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
 .dn-lead-list,.dn-brief-list,.dn-hotlist-rows{scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent;scrollbar-gutter:stable}
 .dn-lead-list::-webkit-scrollbar,.dn-brief-list::-webkit-scrollbar,.dn-hotlist-rows::-webkit-scrollbar{width:7px}
 .dn-lead-list::-webkit-scrollbar-thumb,.dn-brief-list::-webkit-scrollbar-thumb,.dn-hotlist-rows::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:4px}
 .dn-lead-list::-webkit-scrollbar-track,.dn-brief-list::-webkit-scrollbar-track,.dn-hotlist-rows::-webkit-scrollbar-track{background:transparent}
 .dn-lead-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column}
 .dn-lead-item{display:flex;gap:11px;padding:9px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);min-width:0;align-items:flex-start}
 .dn-lead-item:last-child{border-bottom:0}
 .dn-lead-rank{flex:none;font-size:calc(var(--dn-fs,14px)*1.4286);font-weight:800;font-variant-numeric:tabular-nums;color:var(--dsw-alias-brand-primary);line-height:1.15;min-width:28px;text-align:right;opacity:.85}
 .dn-lead-item.dn-first .dn-lead-rank{font-size:calc(var(--dn-fs,14px)*1.8571);opacity:1}
 .dn-lead-body{min-width:0;flex:1}
 .dn-lead-title{font-size:calc(var(--dn-fs,14px)*1);font-weight:700;line-height:1.4;margin:0 0 2px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .dn-lead-item.dn-first .dn-lead-title{font-size:calc(var(--dn-fs,14px)*1.1429);-webkit-line-clamp:2}
 .dn-lead-title a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-lead-title a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-lead-meta{font-size:calc(var(--dn-fs,14px)*0.7857);color:var(--dsw-alias-label-secondary);display:flex;gap:8px;flex-wrap:wrap;overflow:hidden;max-height:1.4em}
 .dn-lead-hot{color:var(--dsw-alias-state-error-primary);font-weight:700}
  .dn-side{display:flex;flex-direction:column;gap:14px;min-width:0;min-height:0}
 .dn-brief{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;min-width:0;min-height:0;flex:0 0 36%;display:flex;flex-direction:column;overflow:hidden}
 .dn-box-title{margin:0 0 10px;font-size:calc(var(--dn-fs,14px)*0.9286);font-weight:800;letter-spacing:2px;display:flex;align-items:center;gap:8px;flex:none}
 .dn-box-title::before{content:'';width:4px;height:15px;background:var(--dsw-alias-brand-primary);border-radius:2px}
 .dn-brief-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;display:block}
.dn-sep{flex:none;width:6px;height:6px;margin-top:6px;border-radius:2px;background:var(--dsw-alias-brand-primary);opacity:.8}
 .dn-brief-item{display:flex;gap:10px;align-items:flex-start;padding:4px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);flex:0 0 auto}
.dn-brief-item:last-child{border-bottom:0}
.dn-brief-text{font-size:calc(var(--dn-fs,14px)*0.8929);line-height:1.45;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-width:0;color:var(--dsw-alias-label-primary);text-decoration:none}
.dn-brief-text:hover{color:var(--dsw-alias-brand-primary)}
  .dn-hotlist{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;min-width:0;min-height:0;flex:1 1 auto;display:flex;flex-direction:column}
  /* Explicit viewport-based cap guarantees a scrollbar regardless of how the host sizes the panel. */
   .dn-hotlist-rows{max-height:38vh;min-height:120px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column}
 .dn-hotrow{display:flex;gap:10px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);min-width:0;align-items:flex-start;flex:0 0 auto}
 .dn-hotrow:last-child{border-bottom:0}
.dn-hotrow-body{min-width:0;flex:1}
 .dn-hotrow-title{font-size:calc(var(--dn-fs,14px)*0.8929);line-height:1.4;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .dn-hotrow-title a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-hotrow-title a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-hotrow-meta{font-size:calc(var(--dn-fs,14px)*0.7857);color:var(--dsw-alias-label-secondary);margin-top:1px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .dn-md-h1{font-size:calc(var(--dn-fs,14px)*1.5);margin:0 0 8px;font-weight:600}
 .dn-md-h2{font-size:calc(var(--dn-fs,14px)*1.0714);margin:20px 0 8px;font-weight:600}
 .dn-md-quote{margin:0 0 4px;padding-left:12px;border-left:3px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);font-size:calc(var(--dn-fs,14px)*0.8571)}
 .dn-md-list{margin:8px 0 0;padding-left:22px;display:flex;flex-direction:column;gap:6px}
 .dn-md-list li{min-width:0}
 .dn-md-p{margin:8px 0}
 .dn-md-hr{border:none;border-top:1px solid var(--dsw-alias-border-l1);margin:18px 0}
 .dn-paper a{color:var(--dsw-alias-brand-primary);text-decoration:none}
 .dn-paper a:hover{text-decoration:underline}
 .dn-alert{margin:8px 0;padding:7px 11px;border-radius:8px;font-size:calc(var(--dn-fs,14px)*0.9286);border:1px solid;flex:none}
 .dn-error{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
 .dn-ok{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}
 .dn-warn{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
 .dn-muted{color:var(--dsw-alias-label-secondary)}
 .dn-settings{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 20px;margin:10px 0;display:grid;gap:10px;flex:none;max-height:40%;overflow:auto}
 .dn-field{display:flex;flex-direction:column;gap:4px}
 .dn-field-label{color:var(--dsw-alias-label-secondary);font-size:calc(var(--dn-fs,14px)*0.8571)}
 .dn-input{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px 10px;font-size:calc(var(--dn-fs,14px)*0.9286);width:220px;max-width:100%;font-family:inherit}
 .dn-checks{display:flex;gap:14px;flex-wrap:wrap;font-size:calc(var(--dn-fs,14px)*0.9286)}
 .dn-range{width:180px;max-width:100%;accent-color:var(--dsw-alias-brand-primary);font-family:inherit;padding:0}
 .dn-check{display:inline-flex;align-items:center;gap:5px;cursor:pointer}
 .dn-hint{font-size:calc(var(--dn-fs,14px)*0.8571);color:var(--dsw-alias-label-secondary)}
 .dn-hint a{color:var(--dsw-alias-brand-primary);text-decoration:none}
  .dn-board{display:flex;flex-direction:column;flex:1;min-height:0;gap:8px}
  .dn-fused-wrap{display:flex;flex-direction:column;flex:1;min-height:0;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:10px 14px;overflow:hidden}
  .dn-fused-note{flex:none;font-size:calc(var(--dn-fs,14px)*0.8214);color:var(--dsw-alias-label-secondary);padding:0 2px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}
  .dn-fused{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent;display:flex;flex-direction:column}
  .dn-fused-row{display:flex;gap:10px;align-items:flex-start;padding:7px 2px;border-bottom:1px dashed var(--dsw-alias-border-l1);min-width:0}
  .dn-fused-row:last-child{border-bottom:0}
  .dn-fused-row.dn-focused{background:var(--dsw-alias-bg-layer-1);border-radius:6px;box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary);padding-left:8px}
  .dn-fused-rank{flex:none;width:24px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--dsw-alias-brand-primary);font-size:calc(var(--dn-fs,14px)*0.9286);line-height:1.6}
  .dn-fused-row:nth-child(n+4) .dn-fused-rank{color:var(--dsw-alias-label-secondary)}
  .dn-fused-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .dn-fused-head{display:flex;align-items:center;gap:8px;min-width:0}
  .dn-focus-badge{flex:none;font-size:calc(var(--dn-fs,14px)*0.75);font-weight:700;line-height:1;padding:3px 6px;border-radius:999px;color:var(--dsw-alias-bg-base);background:var(--dsw-alias-brand-primary);white-space:nowrap;max-width:45%;overflow:hidden;text-overflow:ellipsis}
  .dn-fused-titlewrap{flex:1;min-width:0;overflow:hidden}
  .dn-fused-title{display:inline-block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:calc(var(--dn-fs,14px)*1);font-weight:700;color:var(--dsw-alias-label-primary);text-decoration:none;vertical-align:bottom}
  .dn-fused-title:visited{color:var(--dsw-alias-label-primary)}
  .dn-fused-row:hover .dn-fused-title,.dn-fused-row:focus-within .dn-fused-title{animation:dn-marq var(--dn-dur,8s) linear infinite;text-overflow:clip}
  .dn-fused-row:hover .dn-fused-title:hover{color:var(--dsw-alias-brand-primary)}
  @keyframes dn-marq{0%,8%{transform:translateX(0)}92%,100%{transform:translateX(var(--dn-shift,0))}}
  .dn-fused-sub{font-size:calc(var(--dn-fs,14px)*0.8214);color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .dn-fused-meta{font-size:calc(var(--dn-fs,14px)*0.7857);color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .dn-fused-hint{color:var(--dsw-alias-label-tertiary)}
  .dn-field-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .dn-hint-inline{font-size:calc(var(--dn-fs,14px)*0.8214);color:var(--dsw-alias-label-secondary)}
  .dn-mini{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:2px 8px;font-size:calc(var(--dn-fs,14px)*0.8214);cursor:pointer;font-family:inherit}
  .dn-mini:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
  .dn-checks-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:4px 12px}
  .dn-textarea{width:100%;min-height:52px;resize:vertical;line-height:1.5;font-family:inherit}
  .dn-date-select{max-width:120px}
  .dn-note{font-size:calc(var(--dn-fs,14px)*0.8214);padding:2px 0 0;overflow-wrap:anywhere}
  @media (max-width:760px){.dn-wrap{padding:12px 14px}.dn-fused-title{font-size:calc(var(--dn-fs,14px)*0.9286)}.dn-checks-grid{grid-template-columns:1fr 1fr}}
  @media (prefers-reduced-motion:reduce){.dn-ticker-track,.dn-ticker-live{animation:none}
   .dn-fused-row:hover .dn-fused-title{animation:none;display:block;overflow-x:auto;scrollbar-width:thin}
   /* No animation: let the strip scroll instead of hiding every headline beyond the first. */
   .dn-ticker-viewport{overflow-x:auto;scrollbar-width:thin}}
 `;

    function PanelIcon(props) {
      const s = (props && props.size) || 18;
      return h('svg', {
        width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
        h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }),
        h('rect', { x: 6.5, y: 8, width: 7, height: 4, rx: 1 }),
        h('path', { d: 'M6.5 15h11' }),
        h('path', { d: 'M16 8.5h1.5M16 11h1.5' }));
    }

    function apply(ctx) {
      const { t, locale } = makeTranslator(ctx);

      function useLocaleVersion() {
        const [, setVersion] = React.useState(0);
        React.useEffect(() => {
          if (!locale || typeof locale.subscribe !== 'function') return undefined;
          return locale.subscribe(() => setVersion((v) => v + 1));
        }, []);
      }

      function draftFromConfig(cfg) {
        return {
          enabled: cfg.enabled !== false,
          time: cfg.time,
          itemCount: cfg.itemCount,
          newsCount: cfg.newsCount,
          sources: Array.isArray(cfg.sources) ? [...cfg.sources] : [...SOURCES],
          zhihuSecret: '',
          worldEnabled: cfg.worldEnabled !== false,
          worldTranslation: cfg.worldTranslation !== false,
          worldSources: Array.isArray(cfg.worldSources) ? [...cfg.worldSources] : [],
          focusTopics: Array.isArray(cfg.focusTopics) ? cfg.focusTopics.join('，') : '',
          fontSize: Number(cfg.fontSize) || 14,
          fontFamily: FONT_FAMILIES[cfg.fontFamily] === undefined ? 'auto' : cfg.fontFamily,
        };
      }

      function Settings({ data, draft, setDraft, onSave, onPurge, busy, t }) {
        const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
        const toggleSource = (id) => {
          setDraft((d) => {
            const has = d.sources.includes(id);
            return { ...d, sources: has ? d.sources.filter((s) => s !== id) : [...d.sources, id] };
          });
        };
        // An empty list means "every world source" on the host, so show them all as
        // selected instead of an empty grid that looks like nothing is enabled.
        const allWorldIds = WORLD_SOURCES.map(([id]) => id);
        const worldList = Array.isArray(draft.worldSources) ? draft.worldSources : [];
        const worldAll = worldList.length === 0;
        const worldChecked = (id) => worldAll || worldList.includes(id);
        const toggleWorldSource = (id) => {
          setDraft((d) => {
            const list = Array.isArray(d.worldSources) ? d.worldSources : [];
            const base = list.length === 0 ? allWorldIds : list;
            const next = base.includes(id) ? base.filter((s) => s !== id) : [...base, id];
            // Never collapse to an empty list by clicking: empty means "all" again.
            if (!next.length) return d;
            return { ...d, worldSources: next.length === allWorldIds.length ? [] : next };
          });
        };
        return h('div', { className: 'dn-settings' },
          h('label', { className: 'dn-check', htmlFor: 'dn-enabled' },
            h('input', {
              id: 'dn-enabled', type: 'checkbox',
              checked: draft.enabled !== false,
              onChange: (e) => set('enabled', e.target.checked),
            }),
            t('enabledLabel')),
          h('label', { className: 'dn-check', htmlFor: 'dn-world' },
            h('input', {
              id: 'dn-world', type: 'checkbox',
              checked: draft.worldEnabled !== false,
              onChange: (e) => set('worldEnabled', e.target.checked),
            }),
            t('worldEnabledLabel')),
          h('label', { className: 'dn-check', htmlFor: 'dn-world-zh' },
            h('input', {
              id: 'dn-world-zh', type: 'checkbox',
              checked: draft.worldTranslation !== false,
              onChange: (e) => set('worldTranslation', e.target.checked),
            }),
            t('worldTranslationLabel')),
          h('div', { className: 'dn-row' },
            h('div', { className: 'dn-field' },
              h('label', { className: 'dn-field-label', htmlFor: 'dn-time' }, t('timeLabel')),
              h('input', {
                id: 'dn-time', className: 'dn-input', type: 'time', value: draft.time,
                onChange: (e) => set('time', e.target.value),
              })),
            h('div', { className: 'dn-field' },
              h('label', { className: 'dn-field-label', htmlFor: 'dn-items' }, t('itemsLabel')),
              h('input', {
                id: 'dn-items', className: 'dn-input', type: 'number', min: 3, max: 30, value: draft.itemCount,
                onChange: (e) => set('itemCount', e.target.value),
              })),
            h('div', { className: 'dn-field' },
              h('label', { className: 'dn-field-label', htmlFor: 'dn-news' }, t('newsLabel')),
              h('input', {
                id: 'dn-news', className: 'dn-input', type: 'number', min: 0, max: 15, value: draft.newsCount,
                onChange: (e) => set('newsCount', e.target.value),
              }))),
          h('div', { className: 'dn-row' },
            h('div', { className: 'dn-field' },
              h('label', { className: 'dn-field-label', htmlFor: 'dn-font' }, t('fontLabel')),
              h('select', {
                id: 'dn-font', className: 'dn-input', value: draft.fontFamily || 'auto',
                onChange: (e) => set('fontFamily', e.target.value),
              },
                h('option', { value: 'auto' }, t('fontAuto')),
                h('option', { value: 'sans' }, t('fontSans')),
                h('option', { value: 'serif' }, t('fontSerif')),
                h('option', { value: 'mono' }, t('fontMono')))),
            h('div', { className: 'dn-field' },
              h('label', { className: 'dn-field-label', htmlFor: 'dn-fontsize' },
                `${t('fontSizeLabel')} ${Number(draft.fontSize) || 14}px`),
              h('input', {
                id: 'dn-fontsize', className: 'dn-range', type: 'range', min: 11, max: 20, step: 1,
                value: Number(draft.fontSize) || 14,
                onChange: (e) => set('fontSize', Number(e.target.value)),
              }))),
          h('div', { className: 'dn-field' },
            h('span', { className: 'dn-field-label' }, t('sourcesLabel')),
            h('div', { className: 'dn-checks' },
              SOURCES.map((id) => h('label', { key: id, className: 'dn-check' },
                h('input', {
                  type: 'checkbox',
                  checked: draft.sources.includes(id),
                  onChange: () => toggleSource(id),
                }),
                t('src_' + id))))),
          h('div', { className: 'dn-field' },
            h('div', { className: 'dn-field-head' },
              h('span', { className: 'dn-field-label' }, t('worldSourcesLabel')),
              h('span', { className: 'dn-hint-inline' },
                worldAll ? t('worldAllHint') : `${worldList.length}/${allWorldIds.length}`),
              h('button', {
                type: 'button', className: 'dn-mini',
                onClick: () => set('worldSources', []),
              }, t('selectAll'))),
            h('div', { className: 'dn-checks dn-checks-grid' },
              WORLD_SOURCES.map(([id, label]) => h('label', { key: id, className: 'dn-check' },
                h('input', {
                  type: 'checkbox',
                  checked: worldChecked(id),
                  onChange: () => toggleWorldSource(id),
                }),
                label)))),
          h('div', { className: 'dn-field' },
            h('label', { className: 'dn-field-label', htmlFor: 'dn-focus' }, t('focusLabel')),
            h('textarea', {
              id: 'dn-focus', className: 'dn-input dn-textarea', rows: 2,
              placeholder: t('focusHint'),
              value: draft.focusTopics || '',
              onChange: (e) => set('focusTopics', e.target.value),
            })),
          h('div', { className: 'dn-field' },
            h('label', { className: 'dn-field-label', htmlFor: 'dn-zhihu' }, t('zhihuLabel')),
            h('input', {
              id: 'dn-zhihu', className: 'dn-input', type: 'password', autoComplete: 'off',
              placeholder: data.zhihuConfigured ? t('zhihuSet') : '',
              value: draft.zhihuSecret,
              onChange: (e) => set('zhihuSecret', e.target.value),
            }),
            h('div', { className: 'dn-hint' },
              t('zhihuHint'),
              h('a', { href: 'https://developer.zhihu.com/profile', target: '_blank', rel: 'noreferrer' }, 'developer.zhihu.com/profile'),
              t('zhihuHint2'),
              data.zhihuFromEnv ? ` ${t('zhihuEnv')}` : '')),
          h('div', { className: 'dn-row' },
            h('button', { className: 'dn-btn dn-primary', onClick: onSave, disabled: busy },
              busy ? t('saving') : t('save')),
            h('button', {
              type: 'button', className: 'dn-btn', onClick: onPurge, disabled: busy,
              title: t('purgeHint'),
            }, t('purge'))));
      }

      function Panel() {
        useLocaleVersion();
        const [data, setData] = React.useState(null);
        const [loading, setLoading] = React.useState(true);
        const [pending, setPending] = React.useState('');
        const [error, setError] = React.useState('');
        const [notice, setNotice] = React.useState('');
        const [showSettings, setShowSettings] = React.useState(false);
        const [draft, setDraft] = React.useState(null);
        const [selectedDate, setSelectedDate] = React.useState('');
        const [bodyLoading, setBodyLoading] = React.useState(false);
        const [view, setView] = React.useState('board');
        const seqRef = React.useRef(0);
        const lastRefreshRef = React.useRef(0);
        const pendingRef = React.useRef('');
        const busy = pending !== '';

        function markPending(value) {
          pendingRef.current = value;
          setPending(value);
        }

        // Entering the panel always fetches the latest news. A short throttle avoids
        // double-fetching when mount and a visibility change fire together.
        function autoRefresh() {
          const now = Date.now();
          if (now - lastRefreshRef.current < 8000) return;
          if (pendingRef.current) return; // a refresh is already in flight
          lastRefreshRef.current = now;
          const seq = ++seqRef.current;
          setError('');
          setNotice('');
          // Step 1: show the cached digest immediately (never a long "loading" blank).
          apiGet('/status' + (selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : ''))
            .then((payload) => {
              if (seq !== seqRef.current) return;
              setData(payload);
              setDraft(draftFromConfig(payload.config));
              if (payload.digest) setSelectedDate(payload.digest.date);
              setLoading(false);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); });
          // Step 2: refresh in the background; the UI stays usable while it runs.
          // `silent` keeps opening a panel from pushing to webhooks/phones.
          markPending('run');
          apiPost('/run', { force: true, silent: true })
            .then((payload) => {
              if (seq !== seqRef.current) return;
              const snapshot = (payload && payload.status) || null;
              if (snapshot) {
                setData(snapshot);
                setDraft(draftFromConfig(snapshot.config));
                if (snapshot.digest) setSelectedDate(snapshot.digest.date);
              }
              const result = (payload && payload.result) || {};
              if (payload && payload.ok === false) {
                setError(t('refreshFailed') + (payload.error || ''));
              } else if (result.skipped) {
                // Another run is already going; do not pretend a refresh happened.
                setNotice('');
              } else {
                setNotice(t('refreshed'));
              }
            })
            .catch((e) => {
              if (seq !== seqRef.current) return;
              setError(t('refreshFailed') + (e && e.message ? e.message : e));
            })
            .finally(() => { if (seq === seqRef.current) markPending(''); });
        }

        React.useEffect(() => {
          autoRefresh();
          const onVisible = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') autoRefresh();
          };
          if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
          return () => {
            if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
          };
        }, []);

        // Green banners should not stay forever; they describe a finished action.
        React.useEffect(() => {
          if (!notice) return undefined;
          const timer = setTimeout(() => setNotice(''), 6000);
          return () => clearTimeout(timer);
        }, [notice]);

        function retryLoad() {
          const seq = ++seqRef.current;
          setLoading(true);
          setError('');
          apiGet('/status' + (selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : ''))
            .then((payload) => {
              if (seq !== seqRef.current) return;
              setData(payload);
              setDraft(draftFromConfig(payload.config));
              if (payload.digest) setSelectedDate(payload.digest.date);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) setLoading(false); });
        }

        function loadDate(date) {
          const seq = ++seqRef.current;
          setSelectedDate(date);
          setError('');
          setNotice('');
          setBodyLoading(true);
          apiGet('/status' + (date ? `?date=${encodeURIComponent(date)}` : ''))
            .then((payload) => {
              if (seq !== seqRef.current) return;
              setData(payload);
              if (payload.digest) setSelectedDate(payload.digest.date);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) setBodyLoading(false); });
        }

        function run(force) {
          if (pendingRef.current) return;
          const seq = ++seqRef.current;
          markPending('run');
          setError('');
          setNotice('');
          apiPost('/run', { force })
            .then((payload) => {
              if (seq !== seqRef.current) return;
              if (payload.status) setData(payload.status);
              const result = payload.result || {};
              if (!result.skipped) setNotice(t('done'));
              if (payload.status && payload.status.digest) setSelectedDate(payload.status.digest.date);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) markPending(''); });
        }

        function deliver() {
          if (!data || !data.digest) {
            setError(t('empty'));
            return;
          }
          if (!data.targetsCount) {
            setError(t('noTargets'));
            return;
          }
          if (pendingRef.current) return;
          const seq = ++seqRef.current;
          markPending('deliver');
          setError('');
          setNotice('');
          apiPost('/deliver', {})
            .then((payload) => {
              if (seq !== seqRef.current) return;
              if (payload.status) setData(payload.status);
              const delivery = payload.result && payload.result.delivery;
              setNotice(
                t('delivered') + (delivery && delivery.total ? ` (${delivery.okCount}/${delivery.total})` : ''),
              );
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) markPending(''); });
        }

        function save() {
          if (!draft) return;
          if (!draft.sources.length) {
            setError(t('needSource'));
            return;
          }
          if (pendingRef.current) return;
          const seq = ++seqRef.current;
          markPending('save');
          setError('');
          setNotice('');
          const patch = {
            enabled: draft.enabled !== false,
            time: draft.time,
            itemCount: Number(draft.itemCount),
            newsCount: Number(draft.newsCount),
            sources: draft.sources,
            worldEnabled: draft.worldEnabled !== false,
            worldTranslation: draft.worldTranslation !== false,
            worldSources: Array.isArray(draft.worldSources) ? draft.worldSources : [],
            fontSize: Number(draft.fontSize) || 14,
            fontFamily: draft.fontFamily || 'auto',
            focusTopics: String(draft.focusTopics || '')
              .split(/[,，;；\n]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 20),
          };
          if (draft.zhihuSecret.trim()) patch.zhihuSecret = draft.zhihuSecret.trim();
          apiPost('/config', patch)
            .then((payload) => {
              if (seq !== seqRef.current) return;
              if (payload.status) setData(payload.status);
              if (payload.config) setDraft(draftFromConfig(payload.config));
              setNotice(t('saved'));
              setShowSettings(false);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) markPending(''); });
        }

        // Drop every archived digest except today's, so the date history starts over.
        function purge() {
          if (pendingRef.current) return;
          if (typeof window !== 'undefined' && typeof window.confirm === 'function'
            && !window.confirm(t('purgeConfirm'))) return;
          const seq = ++seqRef.current;
          markPending('purge');
          setError('');
          setNotice('');
          apiPost('/purge', { keepToday: true })
            .then((payload) => {
              if (seq !== seqRef.current) return;
              if (payload.status) {
                setData(payload.status);
                setDraft(draftFromConfig(payload.status.config));
                setSelectedDate('');
              }
              const removed = (payload.result && Array.isArray(payload.result.removed))
                ? payload.result.removed
                : [];
              setNotice(`${t('purged')} ${removed.length}`);
            })
            .catch((e) => { if (seq === seqRef.current) setError(String(e && e.message ? e.message : e)); })
            .finally(() => { if (seq === seqRef.current) markPending(''); });
        }

        const health = (data && data.digest && data.digest.sourceHealth) || (data && data.state && data.state.sourceHealth) || [];
        const dates = (data && data.dates) || [];
        const digest = data && data.digest;
        const st = (data && data.state) || {};
        const cfg = (data && data.config) || {};
        const enabled = cfg.enabled !== false;

        // Only one date line: the currently viewed digest date.
        const subBits = [];
        if (selectedDate) subBits.push(selectedDate);
        else if (data) subBits.push(String(data.today));

        const historyDates = dates.filter(Boolean);
        const datePicker = historyDates.length > 1
          ? h('select', {
              className: 'dn-select dn-date-select',
              'aria-label': t('history'),
              value: selectedDate || '',
              onChange: (e) => loadDate(e.target.value),
            }, historyDates.map((d) => h('option', { key: d, value: d }, d)))
          : null;

        const viewButton = (key, label) => h('button', {
          className: 'dn-btn' + (view === key ? ' dn-active' : ''),
          'aria-pressed': view === key ? 'true' : 'false',
          onClick: () => setView(key),
        }, label);

        const header = h('div', { className: 'dn-head' },
          h('div', { style: { minWidth: 0 } },
            h('h1', { className: 'dn-title' },
              h('span', { className: 'dn-slash' }, '//'), ' ', t('panelTitle'),
              subBits.length ? h('span', { className: 'dn-date' }, subBits.join(' · ')) : null)),
          h('div', { className: 'dn-actions' },
            datePicker,
            h('div', { className: 'dn-actions-seg' },
              viewButton('board', t('boardView')),
              viewButton('md', t('mdView'))),
            h('button', { className: 'dn-btn', onClick: () => setShowSettings((v) => !v) }, t('settings')),
            h('button', {
              className: 'dn-btn', onClick: deliver,
              disabled: busy || !data || !digest || !data.targetsCount,
              title: data && !data.targetsCount ? t('noTargets') : '',
            }, pending === 'deliver' ? t('delivering') : t('redeliver')),
            h('button', { className: 'dn-btn dn-primary', onClick: () => run(true), disabled: busy },
              pending === 'run' ? t('generating') : t('refresh'))));

        const failedRun = st.lastStatus === 'failed' && st.lastError
          ? h('div', { key: 'fail', className: 'dn-alert dn-error', role: 'alert' },
              t('lastFailed') + ': ' + st.lastError)
          : null;
        const deliveryFail = st.delivery && st.delivery.total && st.delivery.okCount < st.delivery.total
          ? h('div', { key: 'dfail', className: 'dn-alert dn-warn', role: 'status' },
              t('deliverPartial') + ': ' +
                (st.delivery.results || []).filter((r) => !r.ok)
                  .map((r) => `${r.type}${r.error ? `（${r.error}）` : ''}`).join('、'))
          : null;

        const alerts = [
          error && data ? h('div', { key: 'err', className: 'dn-alert dn-error', role: 'alert' }, t('failed') + error) : null,
          failedRun,
          deliveryFail,
          notice ? h('div', { key: 'ok', className: 'dn-alert dn-ok', role: 'status' }, notice) : null,
        ];

        const settingsNode = showSettings && data && draft
          ? h(Settings, { data, draft, setDraft, onSave: save, onPurge: purge, busy: pending === 'save', t })
          : null;

        const chipsNode = h('div', { className: 'dn-chips' },
          health.map((hItem) => h('span', {
            key: hItem.id,
            className: 'dn-chip',
            title: hItem.error || hItem.note || '',
            'aria-label': `${hItem.name} ${
              !hItem.ok ? t('pillErr') + (hItem.error ? ': ' + hItem.error : '') : hItem.stale ? t('pillWarn') : t('pillOk')
            }${hItem.count ? ' ' + hItem.count : ''}`,
          },
            h('span', {
              className: 'dn-dot ' + (!hItem.ok ? 'err' : hItem.stale ? 'warn' : 'ok'),
              'aria-hidden': true,
            }),
            hItem.name,
            hItem.count ? ` ${hItem.count}` : '',
            !hItem.ok ? ` ${t('pillErr')}` : hItem.stale ? ` ${t('pillWarn')}` : '')));

        const barNode = h('div', { className: 'dn-bar' }, chipsNode);
        const bodyNode = loading && !data
          ? h('div', { className: 'dn-paper dn-muted' }, t('loading'))
          : error && !data
            ? h('div', { className: 'dn-paper' },
                h('p', { className: 'dn-muted' }, t('failed') + error),
                h('button', { className: 'dn-btn', onClick: retryLoad }, t('retry')))
            : bodyLoading
              ? h('div', { className: 'dn-paper dn-muted' }, t('loading'))
              : !digest
                ? h('article', { className: 'dn-paper' }, h('p', { className: 'dn-muted' }, t('empty')))
                : view === 'md'
                  ? h('article', { className: 'dn-paper' }, renderMarkdown(digest.markdown))
                  : h('div', { className: 'dn-board' },
                      h(FusedBoard, { digest, t }),
                      // The ticker sits at the bottom edge: it never pushes the ranked list down.
                      h(Ticker, { items: Array.isArray(digest.fused) ? digest.fused : [], t }));

        // Font size/family are user settings: preview them from the draft while the
        // settings panel is open, otherwise use what the host has persisted.
        const fontSource = showSettings && draft ? draft : cfg;
        const rootStyle = { '--dn-fs': `${Number(fontSource.fontSize) || 14}px` };
        const familyCss = FONT_FAMILIES[fontSource.fontFamily] || '';
        if (familyCss) rootStyle.fontFamily = familyCss;

        return h('div', { className: 'dn-root', style: rootStyle },
          h('style', null, CSS),
          h('div', { className: 'dn-wrap' }, header, alerts, settingsNode, barNode, bodyNode));
      }

      try {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL, order: 15, label: () => t('panelTitle'),
        }, PanelIcon));
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel));
      } catch (e) {
        try { console.error('[daily-news] slot registration failed', e); } catch { /* ignore */ }
      }
    }

    return { inject: ['slots'], apply };
  },
});
