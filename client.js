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
      redeliver: '重新投递',
      settings: '设置',
      save: '保存设置',
      saved: '设置已保存',
      loading: '加载中…',
      generating: '正在刷新新闻…',
      done: '已刷新新闻',
      delivered: '已投递',
      empty: '还没有速报，正在为你刷新…',
      history: '日期',
      nextRun: '下次自动生成',
      lastRun: '上次生成',
      sourceHealth: '源状态',
      retry: '重试',
      saving: '保存中…',
      delivering: '投递中…',
      noTargets: '未配置投递渠道（可在 panel-config.json 的 targets 添加）',
    enabledLabel: '启用每日定时',
    worldEnabledLabel: '抓取国际媒体（BBC/NPR/France 24 等）',
    worldTranslationLabel: '国际标题自动翻成中文',
    worldRssProxyLabel: '国际源直连失败时走 WM 公共 RSS 代理',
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
      refreshed: '已刷新新闻',
      refreshFailed: '刷新失败：',
      loadFailed: '加载失败：',
      dateLoadFailed: '日期加载失败：',
      loadingDate: '正在加载日期',
      topicSep: '，',
      listSep: '、',
      parenOpen: '（',
      parenClose: '）',
      fontSizeFollow: '跟随宿主字号',
      savedDirty: '设置已保存；保存期间继续输入的内容尚未保存',
      busy_run: '正在刷新新闻，完成前其他操作不可用',
      busy_save: '正在保存设置，完成前其他操作不可用',
      busy_deliver: '正在投递，完成前其他操作不可用',
      busy_purge: '正在清除历史，完成前其他操作不可用',
      purging: '清除中…',
      cancel: '取消',
      purgeDialogTitle: '清除历史速报？',
      purgeConfirmAction: '确认清除历史',
      deliverUnknown: '投递结果未确认',
      deliverUnknownShort: '投递待确认',
      deliverStillUnconfirmed: '服务端还没有这次投递的完成记录，结果仍未确认，可稍后再核对。',
      deliverCheckFailed: '核对失败：',
      deliverFailedConfirmed: '服务端记录显示这次投递失败',
      deliverRetrySame: '按同一编号重试',
      deliverRetrySameHint: '使用同一投递编号，服务端会返回已有结果，不会重复投递',
      checkDelivery: '核对投递状态',
      checking: '核对中…',
      partialNeedsVerify: '上次投递部分失败，但缺少可续投的编号；请稍后刷新状态再试。',
    };
    const DICT_EN = {
      panelTitle: 'Current hotspots',
      refresh: 'Refresh news',
      redeliver: 'Deliver again',
      settings: 'Settings',
      save: 'Save settings',
      saved: 'Settings saved',
      loading: 'Loading…',
      generating: 'Refreshing news…',
      done: 'News refreshed',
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
    worldRssProxyLabel: 'Route blocked world feeds via WM RSS proxy',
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
      refreshed: 'News refreshed',
      refreshFailed: 'Refresh failed: ',
      loadFailed: 'Could not load: ',
      dateLoadFailed: 'Could not load date',
      loadingDate: 'Loading date',
      topicSep: ', ',
      listSep: ', ',
      parenOpen: ' (',
      parenClose: ')',
      fontSizeFollow: 'Follow host font size',
      savedDirty: 'Saved, but what you typed during the save is not saved yet',
      busy_run: 'Refreshing news. Other actions are unavailable until it finishes.',
      busy_save: 'Saving settings. Other actions are unavailable until it finishes.',
      busy_deliver: 'Delivering. Other actions are unavailable until it finishes.',
      busy_purge: 'Clearing history. Other actions are unavailable until it finishes.',
      purging: 'Clearing…',
      cancel: 'Cancel',
      purgeDialogTitle: 'Clear archived digests?',
      purgeConfirmAction: 'Clear history',
      deliverUnknown: 'Delivery result is unconfirmed',
      deliverUnknownShort: 'Delivery unconfirmed',
      deliverStillUnconfirmed: 'The host has no completed record for this delivery yet, so the result is still unconfirmed. Check again shortly.',
      deliverCheckFailed: 'Check failed: ',
      deliverFailedConfirmed: 'The host record shows this delivery failed',
      deliverRetrySame: 'Retry with the same ID',
      deliverRetrySameHint: 'Resends the same delivery operation id; the host returns the stored result instead of delivering twice.',
      checkDelivery: 'Check delivery status',
      checking: 'Checking…',
      partialNeedsVerify: 'The last delivery partially failed but has no resumable operation id. Refresh status and try again.',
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
      ['aljazeera', 'Al Jazeera'], ['scmp', 'SCMP'], ['nikkei', 'Nikkei Asia'],
      ['kyiv', 'Kyiv Independent'],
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

    // Combine the caller's AbortSignal (date switch / unmount) with a 120s timeout.
    // The timer is always cleared by the request wrapper so an aborted read never leaves
    // a dangling timer behind.
    function requestSignal(external) {
      const controller = new AbortController();
      const abortWith = (reason) => {
        try { controller.abort(reason); } catch { /* already aborted */ }
      };
      const timer = setTimeout(() => {
        let reason;
        try { reason = new DOMException('Request timed out', 'TimeoutError'); } catch { reason = new Error('Request timed out'); }
        abortWith(reason);
      }, REQUEST_TIMEOUT_MS);
      const onAbort = () => { clearTimeout(timer); abortWith(external && external.reason); };
      if (external) {
        if (external.aborted) onAbort();
        else external.addEventListener('abort', onAbort, { once: true });
      }
      return {
        signal: controller.signal,
        cleanup() {
          clearTimeout(timer);
          if (external) external.removeEventListener('abort', onAbort);
        },
      };
    }

    // A response from the server (even an error response) is a definite answer: retrying
    // a failed write is safe. Network failures / timeouts have no `definite` flag because
    // the request may already have been executed by the host.
    function httpError(message, status) {
      const err = new Error(message);
      // 5xx / gateway-timeout responses do not prove the write was not executed: an
      // upstream may have delivered the request before the response was lost. Only a
      // definite client/server rejection is safe to treat as "not performed".
      err.definite = !(status >= 500 || status === 408);
      if (status) err.status = status;
      return err;
    }

    function apiGet(path, external) {
      const guard = requestSignal(external);
      return fetch(API + path, {
        headers: { Accept: 'application/json' },
        signal: guard.signal,
      }).then(async (res) => {
        let payload = null;
        try { payload = await res.json(); } catch { payload = null; }
        if (!res.ok || !payload || payload.ok === false) {
          throw httpError((payload && payload.error) || `HTTP ${res.status}`, res.status);
        }
        return payload;
      }).finally(() => guard.cleanup());
    }

    function apiPost(path, body, external) {
      const guard = requestSignal(external);
      return fetch(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body || {}),
        signal: guard.signal,
      }).then(async (res) => {
        let payload = null;
        try { payload = await res.json(); } catch { payload = null; }
        if (!res.ok || !payload || payload.ok === false) {
          throw httpError((payload && payload.error) || `HTTP ${res.status}`, res.status);
        }
        return payload;
      }).finally(() => guard.cleanup());
    }

    function errorText(e) {
      return String(e && e.message ? e.message : e);
    }

    function newOperationId() {
      try {
        if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
          return crypto.randomUUID();
        }
      } catch { /* fall through */ }
      return 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    // 0 means "follow the host font size"; otherwise the reading size stays inside the
    // range the slider offers (11–20px). CSS roles derived from it carry a 12px floor.
    function fontSizeValue(value) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) return 0;
      return Math.max(11, Math.min(20, Math.round(n)));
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
      // The second pass exists only to make the CSS marquee loop seamless. It is pure
      // decoration: hidden from assistive tech and rendered without links so it can never
      // become a second Tab stop for the same headline.
      const doubled = rows.concat(rows.map((r) => ({ ...r, key: `${r.key}-dup`, dup: true })));
      const track = h('div', { className: 'dn-ticker-track', style: { animationDuration: duration + 's' } },
        doubled.map((row) => h('span', {
          key: row.key,
          className: 'dn-ticker-item',
          'aria-hidden': row.dup ? 'true' : undefined,
        },
          h('span', { className: 'dn-ticker-num' }, String(row.num).padStart(2, '0')),
          row.url && !row.dup
            ? h('a', { href: row.url, target: '_blank', rel: 'noreferrer' }, row.text)
            : h('span', null, row.text))));
      return h('div', { className: 'dn-ticker' + (paused ? ' dn-paused' : '') },
        h('div', { className: 'dn-ticker-tag' },
          h('span', { className: 'dn-ticker-live', 'aria-hidden': true }), t('ticker')),
        h('div', { className: 'dn-ticker-viewport' }, track),
        h('button', {
          type: 'button',
          className: 'dn-ticker-pause',
          title: paused ? t('playTicker') : t('pauseTicker'),
          'aria-label': paused ? t('playTicker') : t('pauseTicker'),
          'aria-pressed': paused ? 'true' : 'false',
          onClick: () => setPaused((v) => !v),
        }, h('span', { 'aria-hidden': true }, paused ? '▶' : '❚❚')));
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
          ? h('span', { className: 'dn-focus-badge', key: 'f' }, t('focusBadge') + ' ' + item.focus.join(t('listSep')))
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
 /* Editorial stage: on a roomy viewport the columns scroll inside a fixed stage. The wrap
    itself can always scroll, and short/narrow viewports drop the fixed heights entirely, so
    large host font sizes and small windows can never clip actions or the digest body. */
 .dn-root,.dn-root *{box-sizing:border-box}
 .dn-root{--dn-base:var(--dn-fs, 1em);height:100%;min-height:0;max-height:100%;overflow:hidden;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:max(12px,calc(var(--dn-base)*1));line-height:1.5}
 .dn-wrap{display:flex;flex-direction:column;height:100%;min-height:0;overflow-y:auto;overflow-x:hidden;max-width:1080px;width:100%;min-width:0;margin:0 auto;padding:14px 20px 14px}
 .dn-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex:none;padding-bottom:10px;border-bottom:2px solid var(--dsw-alias-brand-primary)}
 .dn-title{margin:0;font-size:clamp(20px,2.6vh,28px);font-weight:800;letter-spacing:2px;line-height:1.1;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
 .dn-title .dn-slash{color:var(--dsw-alias-brand-primary)}
 .dn-date{color:var(--dsw-alias-label-secondary);font-size:max(12px,calc(var(--dn-base)*0.8571));font-weight:500;letter-spacing:.4px;white-space:nowrap}
 .dn-actions{display:flex;gap:8px;flex-wrap:wrap}
 .dn-btn{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 12px;font-size:max(12px,calc(var(--dn-base)*0.9286));cursor:pointer;font-family:inherit}
 .dn-btn:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary)}
 .dn-btn:disabled{opacity:.55;cursor:default}
 .dn-btn.dn-primary{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
 .dn-btn.dn-active{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-color:var(--dsw-alias-brand-primary)}
 .dn-actions-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;overflow:hidden}
 .dn-actions-seg .dn-btn{border:0;border-radius:0}
 .dn-actions-seg .dn-btn+.dn-btn{border-left:1px solid var(--dsw-alias-border-l2)}
 .dn-ticker{display:flex;align-items:center;gap:0;min-height:38px;height:auto;margin-top:10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-layer-1);flex:none}
 .dn-ticker-tag{flex:none;display:flex;align-items:center;gap:7px;align-self:stretch;padding:0 14px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:800;font-size:max(12px,calc(var(--dn-base)*0.9286));letter-spacing:1px;white-space:nowrap}
 .dn-ticker-live{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-bg-base);animation:dn-blink 1.2s infinite}
 @keyframes dn-blink{0%,100%{opacity:1}50%{opacity:.25}}
 .dn-ticker-viewport{flex:1;min-width:0;overflow:hidden;align-self:stretch;display:flex;align-items:center}
 .dn-ticker-track{display:inline-flex;align-items:center;white-space:nowrap;will-change:transform;animation:dn-scroll 38s linear infinite}
 .dn-ticker:hover .dn-ticker-track,.dn-ticker:focus-within .dn-ticker-track,.dn-ticker.dn-paused .dn-ticker-track{animation-play-state:paused}
 @keyframes dn-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
 .dn-ticker-item{display:inline-flex;align-items:center;gap:10px;padding:0 26px;font-size:max(12px,calc(var(--dn-base)*1.0714));border-right:1px solid var(--dsw-alias-border-l1)}
 .dn-ticker-item a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-ticker-item a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-ticker-num{color:var(--dsw-alias-brand-primary);font-weight:700;font-variant-numeric:tabular-nums}
 .dn-ticker-pause{flex:none;width:34px;align-self:stretch;border:0;border-left:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:max(12px,calc(var(--dn-base)*1))}
 .dn-ticker-empty{padding:0 16px;color:var(--dsw-alias-label-secondary);font-size:max(12px,calc(var(--dn-base)*0.9286))}
 .dn-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;flex:none;margin:10px 0 8px}
 .dn-row{display:flex;align-items:center;gap:8px;font-size:max(12px,calc(var(--dn-base)*0.9286));flex-wrap:wrap}
 .dn-select{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:4px 8px;font-size:max(12px,calc(var(--dn-base)*0.9286));font-family:inherit}
 .dn-chips{display:flex;gap:6px;flex-wrap:wrap;min-width:0}
 .dn-chip{display:inline-flex;align-items:center;gap:5px;font-size:max(12px,calc(var(--dn-base)*0.8571));color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:999px;padding:2px 9px}
 .dn-chip-details{display:inline-block;padding:0;max-width:100%}
 .dn-chip-summary{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;cursor:pointer;list-style:none;border-radius:999px}
 .dn-chip-summary::-webkit-details-marker{display:none}
 .dn-chip-detail{display:block;padding:2px 9px 7px;max-width:420px;font-size:max(12px,calc(var(--dn-base)*0.8571));color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
 .dn-bar-notes{display:flex;gap:10px;flex-wrap:wrap;min-width:0}
 .dn-bar-notes span{overflow-wrap:anywhere}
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
 .dn-lead-rank{flex:none;font-size:max(12px,calc(var(--dn-base)*1.4286));font-weight:800;font-variant-numeric:tabular-nums;color:var(--dsw-alias-brand-primary);line-height:1.15;min-width:28px;text-align:right;opacity:.85}
 .dn-lead-item.dn-first .dn-lead-rank{font-size:max(12px,calc(var(--dn-base)*1.8571));opacity:1}
 .dn-lead-body{min-width:0;flex:1}
 .dn-lead-title{font-size:max(12px,calc(var(--dn-base)*1));font-weight:700;line-height:1.4;margin:0 0 2px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .dn-lead-item.dn-first .dn-lead-title{font-size:max(12px,calc(var(--dn-base)*1.1429));-webkit-line-clamp:2}
 .dn-lead-title a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-lead-title a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-lead-meta{font-size:max(12px,calc(var(--dn-base)*0.7857));color:var(--dsw-alias-label-secondary);display:flex;gap:8px;flex-wrap:wrap;overflow:hidden;max-height:1.4em}
 .dn-lead-hot{color:var(--dsw-alias-label-primary);font-weight:700}
  .dn-side{display:flex;flex-direction:column;gap:14px;min-width:0;min-height:0}
 .dn-brief{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;min-width:0;min-height:0;flex:0 0 36%;display:flex;flex-direction:column;overflow:hidden}
 .dn-box-title{margin:0 0 10px;font-size:max(12px,calc(var(--dn-base)*0.9286));font-weight:800;letter-spacing:2px;display:flex;align-items:center;gap:8px;flex:none}
 .dn-box-title::before{content:'';width:4px;height:15px;background:var(--dsw-alias-brand-primary);border-radius:2px}
 .dn-brief-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;display:block}
.dn-sep{flex:none;width:6px;height:6px;margin-top:6px;border-radius:2px;background:var(--dsw-alias-brand-primary);opacity:.8}
 .dn-brief-item{display:flex;gap:10px;align-items:flex-start;padding:4px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);flex:0 0 auto}
.dn-brief-item:last-child{border-bottom:0}
.dn-brief-text{font-size:max(12px,calc(var(--dn-base)*0.8929));line-height:1.45;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-width:0;color:var(--dsw-alias-label-primary);text-decoration:none}
.dn-brief-text:hover{color:var(--dsw-alias-brand-primary)}
  .dn-hotlist{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;min-width:0;min-height:0;flex:1 1 auto;display:flex;flex-direction:column}
  /* Explicit viewport-based cap guarantees a scrollbar regardless of how the host sizes the panel. */
   .dn-hotlist-rows{max-height:38vh;min-height:120px;overflow-y:auto;overflow-x:hidden;display:flex;flex-direction:column}
 .dn-hotrow{display:flex;gap:10px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);min-width:0;align-items:flex-start;flex:0 0 auto}
 .dn-hotrow:last-child{border-bottom:0}
.dn-hotrow-body{min-width:0;flex:1}
 .dn-hotrow-title{font-size:max(12px,calc(var(--dn-base)*0.8929));line-height:1.4;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 .dn-hotrow-title a{color:var(--dsw-alias-label-primary);text-decoration:none}
 .dn-hotrow-title a:hover{color:var(--dsw-alias-brand-primary)}
 .dn-hotrow-meta{font-size:max(12px,calc(var(--dn-base)*0.7857));color:var(--dsw-alias-label-secondary);margin-top:1px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .dn-md-h1{font-size:max(12px,calc(var(--dn-base)*1.5));margin:0 0 8px;font-weight:600}
 .dn-md-h2{font-size:max(12px,calc(var(--dn-base)*1.0714));margin:20px 0 8px;font-weight:600}
 .dn-md-quote{margin:0 0 4px;padding-left:12px;border-left:3px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);font-size:max(12px,calc(var(--dn-base)*0.8571))}
 .dn-md-list{margin:8px 0 0;padding-left:22px;display:flex;flex-direction:column;gap:6px}
 .dn-md-list li{min-width:0}
 .dn-md-p{margin:8px 0}
 .dn-md-hr{border:none;border-top:1px solid var(--dsw-alias-border-l1);margin:18px 0}
 .dn-paper a{color:var(--dsw-alias-brand-primary);text-decoration:none}
 .dn-paper a:hover{text-decoration:underline}
 .dn-alert{margin:8px 0;padding:7px 11px;border-radius:8px;font-size:max(12px,calc(var(--dn-base)*0.9286));border:1px solid;flex:none}
 .dn-error{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-state-error-primary);border-left:4px solid var(--dsw-alias-state-error-primary)}
 .dn-ok{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-state-success-primary);border-left:4px solid var(--dsw-alias-state-success-primary)}
 .dn-warn{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-state-warn-primary);border-left:4px solid var(--dsw-alias-state-warn-primary)}
 .dn-alert-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
 .dn-alert strong{font-weight:700}
 .dn-muted{color:var(--dsw-alias-label-secondary)}
 .dn-settings{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px 20px;margin:10px 0;display:grid;gap:10px;flex:none;max-height:40%;overflow:auto}
 .dn-field{display:flex;flex-direction:column;gap:4px}
 .dn-fieldset{border:0;margin:0;padding:0;min-width:0}
 .dn-check-inline{margin-top:2px}
 .dn-field-label{color:var(--dsw-alias-label-secondary);font-size:max(12px,calc(var(--dn-base)*0.8571))}
 .dn-input{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px 10px;font-size:max(12px,calc(var(--dn-base)*0.9286));width:220px;max-width:100%;font-family:inherit}
 .dn-checks{display:flex;gap:14px;flex-wrap:wrap;font-size:max(12px,calc(var(--dn-base)*0.9286))}
 .dn-range{width:180px;max-width:100%;accent-color:var(--dsw-alias-brand-primary);font-family:inherit;padding:0}
 .dn-range:disabled{opacity:.55}
 .dn-check{display:inline-flex;align-items:center;gap:5px;cursor:pointer}
 .dn-hint{font-size:max(12px,calc(var(--dn-base)*0.8571));color:var(--dsw-alias-label-secondary)}
 .dn-hint a{color:var(--dsw-alias-brand-primary);text-decoration:none}
  .dn-board{display:flex;flex-direction:column;flex:1;min-height:240px;gap:8px}
  .dn-fused-wrap{display:flex;flex-direction:column;flex:1;min-height:0;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:10px 14px;overflow:hidden}
  .dn-fused-note{flex:none;font-size:max(12px,calc(var(--dn-base)*0.8214));color:var(--dsw-alias-label-secondary);padding:0 2px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}
  .dn-fused{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent;display:flex;flex-direction:column}
  .dn-fused-row{display:flex;gap:10px;align-items:flex-start;padding:7px 2px;border-bottom:1px dashed var(--dsw-alias-border-l1);min-width:0}
  .dn-fused-row:last-child{border-bottom:0}
  .dn-fused-row.dn-focused{background:var(--dsw-alias-bg-layer-1);border-radius:6px;box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary);padding-left:8px}
  .dn-fused-rank{flex:none;width:24px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--dsw-alias-brand-primary);font-size:max(12px,calc(var(--dn-base)*0.9286));line-height:1.6}
  .dn-fused-row:nth-child(n+4) .dn-fused-rank{color:var(--dsw-alias-label-secondary)}
  .dn-fused-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .dn-fused-head{display:flex;align-items:center;gap:8px;min-width:0}
  .dn-focus-badge{flex:none;font-size:max(12px,calc(var(--dn-base)*0.75));font-weight:700;line-height:1;padding:3px 6px;border-radius:999px;color:var(--dsw-alias-bg-base);background:var(--dsw-alias-brand-primary);white-space:nowrap;max-width:45%;overflow:hidden;text-overflow:ellipsis}
  .dn-fused-titlewrap{flex:1;min-width:0;overflow:hidden}
  .dn-fused-title{display:inline-block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:max(12px,calc(var(--dn-base)*1));font-weight:700;color:var(--dsw-alias-label-primary);text-decoration:none;vertical-align:bottom}
  .dn-fused-title:visited{color:var(--dsw-alias-label-primary)}
  .dn-fused-row:hover .dn-fused-title,.dn-fused-row:focus-within .dn-fused-title{animation:dn-marq var(--dn-dur,8s) linear infinite;text-overflow:clip}
  .dn-fused-row:hover .dn-fused-title:hover{color:var(--dsw-alias-brand-primary)}
  @keyframes dn-marq{0%,8%{transform:translateX(0)}92%,100%{transform:translateX(var(--dn-shift,0))}}
  .dn-fused-sub{font-size:max(12px,calc(var(--dn-base)*0.8214));color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .dn-fused-meta{font-size:max(12px,calc(var(--dn-base)*0.7857));color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dn-fused-hint{color:var(--dsw-alias-label-secondary)}
  .dn-field-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .dn-hint-inline{font-size:max(12px,calc(var(--dn-base)*0.8214));color:var(--dsw-alias-label-secondary)}
  .dn-mini{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:2px 8px;font-size:max(12px,calc(var(--dn-base)*0.8214));cursor:pointer;font-family:inherit}
  .dn-mini:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
  .dn-checks-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:4px 12px}
  .dn-textarea{width:100%;min-height:52px;resize:vertical;line-height:1.5;font-family:inherit}
  .dn-date-select{max-width:120px}
  .dn-note{font-size:max(12px,calc(var(--dn-base)*0.8214));padding:2px 0 0;overflow-wrap:anywhere}
  /* Confirmation dialog: host-like surface, only public tokens, safe default focus. */
  .dn-modal{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45)}
  .dn-dialog{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:20px 22px;max-width:440px;width:100%;max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35);font-size:max(12px,calc(var(--dn-base)*1))}
  .dn-dialog-title{margin:0 0 8px;font-size:1.2em;font-weight:700}
  .dn-dialog-text{margin:0 0 16px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
  .dn-dialog-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
  .dn-btn.dn-danger{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-state-error-primary)}
  .dn-btn.dn-danger:hover{border-color:var(--dsw-alias-state-error-primary);outline:1px solid var(--dsw-alias-state-error-primary)}
  .dn-btn:focus-visible,.dn-mini:focus-visible,.dn-select:focus-visible,.dn-chip-summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
  @media (max-width:760px){
   .dn-wrap{padding:12px 14px}
   .dn-fused-title{font-size:max(12px,calc(var(--dn-base)*0.9286))}
   .dn-checks-grid{grid-template-columns:1fr 1fr}
   .dn-head{align-items:flex-start}
  }
  /* Short or narrow windows: drop the fixed stage and let the whole panel scroll. */
  @media (max-width:760px),(max-height:800px){
   .dn-root{height:100%;min-height:0;max-height:100%;overflow-y:auto;overflow-x:hidden}
   .dn-wrap{height:auto;min-height:0;overflow:visible}
   .dn-board{flex:none;min-height:0}
   .dn-fused-wrap{flex:none;overflow:visible}
   .dn-fused{overflow:visible}
   .dn-paper{overflow:visible}
   .dn-settings{max-height:none;overflow:visible}
   .dn-hotlist-rows{max-height:none;overflow:visible}
   .dn-lead,.dn-brief,.dn-hotlist{flex:none;overflow:visible}
   .dn-lead-list,.dn-brief-list{overflow:visible}
  }
  @media (prefers-reduced-motion:reduce){
   .dn-ticker-track,.dn-ticker-live,.dn-fused-title{animation:none!important}
   /* No animation: wrap the full headline so nothing hides behind a hover/focus marquee. */
   .dn-fused-row:hover .dn-fused-title,.dn-fused-row:focus-within .dn-fused-title{display:block;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
   .dn-fused-titlewrap{overflow:visible}
   /* No animation: let the strip scroll instead of hiding every headline beyond the first. */
   .dn-ticker-viewport{overflow-x:auto;scrollbar-width:thin}
  }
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
          worldRssProxy: !!cfg.worldRssProxy,
          worldSources: Array.isArray(cfg.worldSources) ? [...cfg.worldSources] : [],
          focusTopics: Array.isArray(cfg.focusTopics) ? cfg.focusTopics.join(t('topicSep')) : '',
          fontSize: fontSizeValue(cfg.fontSize),
          fontFamily: FONT_FAMILIES[cfg.fontFamily] === undefined ? 'auto' : cfg.fontFamily,
        };
      }

      function Settings(props) {
        const { data, draft, onDraftChange, onSave, onPurge, busy, busyHint, saving, purging, t, purgeTriggerRef } = props;
        const set = (key, value) => onDraftChange((d) => ({ ...d, [key]: value }));
        const toggleSource = (id) => {
          onDraftChange((d) => {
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
          onDraftChange((d) => {
            const list = Array.isArray(d.worldSources) ? d.worldSources : [];
            const base = list.length === 0 ? allWorldIds : list;
            const next = base.includes(id) ? base.filter((s) => s !== id) : [...base, id];
            // Never collapse to an empty list by clicking: empty means "all" again.
            if (!next.length) return d;
            return { ...d, worldSources: next.length === allWorldIds.length ? [] : next };
          });
        };
        const fontAuto = fontSizeValue(draft.fontSize) === 0;
        const fontNumber = fontAuto ? 14 : fontSizeValue(draft.fontSize);
        return h('div', { className: 'dn-settings', id: 'dn-settings-panel' },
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
          h('label', { className: 'dn-check', htmlFor: 'dn-world-proxy' },
            h('input', {
              id: 'dn-world-proxy', type: 'checkbox',
              checked: !!draft.worldRssProxy,
              onChange: (e) => set('worldRssProxy', e.target.checked),
            }),
            t('worldRssProxyLabel')),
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
                `${t('fontSizeLabel')} ${fontAuto ? t('fontSizeFollow') : `${fontNumber}px`}`),
              h('input', {
                id: 'dn-fontsize', className: 'dn-range', type: 'range', min: 11, max: 20, step: 1,
                value: fontNumber, disabled: fontAuto,
                onChange: (e) => set('fontSize', Number(e.target.value)),
              }),
              h('label', { className: 'dn-check dn-check-inline', htmlFor: 'dn-fontsize-auto' },
                h('input', {
                  id: 'dn-fontsize-auto', type: 'checkbox', checked: fontAuto,
                  onChange: (e) => set('fontSize', e.target.checked ? 0 : 14),
                }),
                t('fontSizeFollow')))),
          h('fieldset', { className: 'dn-field dn-fieldset' },
            h('legend', { className: 'dn-field-label' }, t('sourcesLabel')),
            h('div', { className: 'dn-checks' },
              SOURCES.map((id) => h('label', { key: id, className: 'dn-check' },
                h('input', {
                  type: 'checkbox',
                  checked: draft.sources.includes(id),
                  onChange: () => toggleSource(id),
                }),
                t('src_' + id))))),
          h('fieldset', { className: 'dn-field dn-fieldset' },
            h('legend', { className: 'dn-field-label' }, t('worldSourcesLabel')),
            h('div', { className: 'dn-field-head' },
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
          h('div', { className: 'dn-row dn-settings-actions' },
            h('button', {
              type: 'button', className: 'dn-btn dn-primary', onClick: onSave,
              disabled: busy, title: busy ? busyHint : '',
            }, saving ? t('saving') : t('save')),
            h('button', {
              type: 'button', ref: purgeTriggerRef, className: 'dn-btn', onClick: onPurge, disabled: busy,
              title: t('purgeHint'),
            }, purging ? t('purging') : t('purge'))));
      }

      function Panel() {
        useLocaleVersion();
        const [data, setData] = React.useState(null);
        // Status reading (initial / retry) has its own state machine, separate from writes.
        const [statusPhase, setStatusPhase] = React.useState('loading'); // loading | ready | error
        const [statusError, setStatusError] = React.useState('');
        const [runState, setRunState] = React.useState('idle'); // idle | running
        const [runError, setRunError] = React.useState('');
        const [saveState, setSaveState] = React.useState('idle'); // idle | saving
        const [saveError, setSaveError] = React.useState('');
        const [deliverState, setDeliverState] = React.useState('idle'); // idle | delivering
        const [deliverError, setDeliverError] = React.useState('');
        const [purgeState, setPurgeState] = React.useState('idle'); // idle | purging
        const [purgeError, setPurgeError] = React.useState('');
        const [notice, setNotice] = React.useState('');
        const [showSettings, setShowSettings] = React.useState(false);
        const [draft, setDraft] = React.useState(null);
        const [selectedDate, setSelectedDate] = React.useState('');
        const [dateLoad, setDateLoad] = React.useState({ loading: false, target: '', error: '' });
        const [view, setView] = React.useState('board');
        const [confirmPurge, setConfirmPurge] = React.useState(false);
        // A write that got no answer is neither success nor failure: hold its operation id
        // and force the user to verify or explicitly resend the same idempotent operation.
        const [deliveryUnknown, setDeliveryUnknown] = React.useState(null); // { operationId, message }
        const [deliveryChecking, setDeliveryChecking] = React.useState(false);

        const mountedRef = React.useRef(true);
        const statusSeqRef = React.useRef(0);
        const dateSeqRef = React.useRef(0);
        const runSeqRef = React.useRef(0);
        const statusAbortRef = React.useRef(null);
        const dateAbortRef = React.useRef(null);
        const runAbortRef = React.useRef(null);
        const saveAbortRef = React.useRef(null);
        const deliverAbortRef = React.useRef(null);
        const purgeAbortRef = React.useRef(null);
        const deliverCheckAbortRef = React.useRef(null);
        // The single write slot: run | save | deliver | purge. Date/status reads never take it.
        const mutexRef = React.useRef('');
        const lastRefreshRef = React.useRef(0);
        const draftRef = React.useRef(null);
        const draftDirtyRef = React.useRef(false);
        const draftRevRef = React.useRef(0);
        const selectedDateRef = React.useRef('');
        // >0 once the user explicitly picks a date: that choice outranks background snapshots.
        const dateIntentRef = React.useRef(0);
        // Bumped whenever a newer server snapshot is applied; older reads then skip their data.
        const snapshotEpochRef = React.useRef(0);
        const lastDeliveryOpRef = React.useRef(null);
        const wrapRef = React.useRef(null);
        const purgeTriggerRef = React.useRef(null);
        const purgeCancelRef = React.useRef(null);
        const purgeDialogRef = React.useRef(null);
        const purgeDialogWasOpenRef = React.useRef(false);

        const busyKind = saveState === 'saving' ? 'save'
          : deliverState === 'delivering' ? 'deliver'
            : purgeState === 'purging' ? 'purge'
              : runState === 'running' ? 'run' : '';
        const busy = busyKind !== '';
        const busyHint = busy ? t('busy_' + busyKind) : '';

        function putDraft(next, dirty) {
          draftRef.current = next;
          draftDirtyRef.current = !!dirty;
          if (dirty) draftRevRef.current += 1;
          if (mountedRef.current) setDraft(next);
        }

        function changeDraft(updater) {
          const prev = draftRef.current;
          if (!prev) return;
          const next = typeof updater === 'function' ? updater(prev) : updater;
          if (!next || next === prev) return;
          draftRef.current = next;
          draftDirtyRef.current = true;
          draftRevRef.current += 1;
          if (mountedRef.current) setDraft(next);
        }

        // Apply a server snapshot. A background response may refresh the baseline config,
        // but it must never overwrite edits the user has not saved yet. A date the user
        // explicitly picked is also sticky: a snapshot for another date (for example
        // today's /run result while an archive digest is open) only merges metadata.
        function adoptSnapshot(snapshot, opts) {
          if (!snapshot || typeof snapshot !== 'object' || !mountedRef.current) return;
          const dateRequest = !!(opts && opts.dateRequest);
          const snapDate = snapshot.digest && snapshot.digest.date ? String(snapshot.digest.date) : '';
          const current = selectedDateRef.current;
          const pinned = dateIntentRef.current > 0;
          snapshotEpochRef.current += 1;
          if (dateRequest) {
            // A date response answers the user's choice: commit only its digest and the
            // archive list. Config/state stay on the newest baseline, so a response that
            // lands after a completed save (new config) or purge (archive deleted) can
            // never roll the panel back to what the server saw when the read started.
            setData((prev) => {
              if (!prev || !prev.digest) return snapshot;
              return {
                ...prev,
                digest: snapshot.digest,
                dates: Array.isArray(snapshot.dates) && snapshot.dates.length ? snapshot.dates : prev.dates,
              };
            });
            const nextDate = snapDate || ((opts && opts.fallbackDate) || '');
            selectedDateRef.current = nextDate;
            setSelectedDate(nextDate);
            return;
          }
          const canReplaceView = !pinned || !current || !snapDate || snapDate === current;
          if (canReplaceView) {
            setData(snapshot);
            if (snapshot.config && !draftDirtyRef.current) {
              putDraft(draftFromConfig(snapshot.config), false);
            }
            if (snapDate) {
              selectedDateRef.current = snapDate;
              setSelectedDate(snapDate);
            } else if (!current) {
              selectedDateRef.current = '';
              setSelectedDate('');
            }
          } else {
            // Keep the chosen date and its digest; refresh everything else (state, config…).
            setData((prev) => {
              if (!prev) return snapshot;
              return {
                ...prev,
                ...snapshot,
                digest: prev.digest,
                dates: Array.isArray(prev.dates) && prev.dates.length ? prev.dates : snapshot.dates,
              };
            });
            if (snapshot.config && !draftDirtyRef.current) {
              putDraft(draftFromConfig(snapshot.config), false);
            }
          }
        }

        // ---- reads (status / date): each has its own sequence and AbortController ----
        function loadStatus() {
          if (!mountedRef.current) return;
          const token = ++statusSeqRef.current;
          if (statusAbortRef.current) { try { statusAbortRef.current.abort(); } catch { /* ignore */ } }
          const ctrl = new AbortController();
          statusAbortRef.current = ctrl;
          const epoch = snapshotEpochRef.current;
          const date = selectedDateRef.current;
          setStatusPhase('loading');
          setStatusError('');
          apiGet('/status' + (date ? `?date=${encodeURIComponent(date)}` : ''), ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current || token !== statusSeqRef.current) return;
              setStatusPhase('ready');
              setStatusError('');
              if (epoch === snapshotEpochRef.current) adoptSnapshot(payload);
            })
            .catch((e) => {
              if (!mountedRef.current || token !== statusSeqRef.current) return;
              // A newer snapshot (for example a finished /run) landed while this read was
              // in flight: its failure is stale and must not replace the fresh data/state.
              if (epoch !== snapshotEpochRef.current) {
                setStatusPhase('ready');
                setStatusError('');
                return;
              }
              setStatusPhase('error');
              setStatusError(errorText(e));
            })
            .finally(() => { if (statusAbortRef.current === ctrl) statusAbortRef.current = null; });
        }

        function retryLoad() {
          if (statusPhase === 'loading') return;
          loadStatus();
        }

        function loadDate(date) {
          if (!mountedRef.current) return;
          // The user picked this date: from now on background snapshots must not take it away.
          dateIntentRef.current += 1;
          const token = ++dateSeqRef.current;
          if (dateAbortRef.current) { try { dateAbortRef.current.abort(); } catch { /* ignore */ } }
          const ctrl = new AbortController();
          dateAbortRef.current = ctrl;
          setDateLoad({ loading: true, target: date, error: '' });
          setNotice('');
          apiGet('/status' + (date ? `?date=${encodeURIComponent(date)}` : ''), ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current || token !== dateSeqRef.current) return;
              // A date response is a direct answer to the user's choice, so a /run snapshot
              // that landed in between must not invalidate it.
              adoptSnapshot(payload, { dateRequest: true, fallbackDate: date });
              // A date is only committed with its digest, so the title can never lead the body.
              setDateLoad({ loading: false, target: '', error: '' });
            })
            .catch((e) => {
              if (!mountedRef.current || token !== dateSeqRef.current) return;
              setDateLoad({ loading: false, target: date, error: errorText(e) });
            })
            .finally(() => { if (dateAbortRef.current === ctrl) dateAbortRef.current = null; });
        }

        function retryDate() {
          if (dateLoad.loading) return;
          const target = dateLoad.target || selectedDateRef.current;
          if (target) loadDate(target);
        }

        // ---- the single write slot: run / save / deliver / purge ----
        function startRun(opts) {
          if (!mountedRef.current || mutexRef.current) return;
          const force = !!(opts && opts.force);
          const silent = !!(opts && opts.silent);
          const runToken = ++runSeqRef.current;
          mutexRef.current = 'run';
          setRunState('running');
          setRunError('');
          setNotice('');
          const ctrl = new AbortController();
          runAbortRef.current = ctrl;
          apiPost('/run', { force, silent }, ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current || runToken !== runSeqRef.current) return;
              const result = (payload && payload.result) || {};
              const snapshot = payload && payload.status;
              if (snapshot) {
                adoptSnapshot(snapshot);
                setStatusPhase('ready');
                setStatusError('');
              }
              setRunError('');
              if (!result.skipped) setNotice(silent ? t('refreshed') : t('done'));
            })
            .catch((e) => {
              if (!mountedRef.current || runToken !== runSeqRef.current) return;
              setRunError(errorText(e));
            })
            .finally(() => {
              // The initiator always releases its own slot, regardless of any read in flight.
              if (runToken === runSeqRef.current && runAbortRef.current === ctrl) {
                runAbortRef.current = null;
                if (mutexRef.current === 'run') mutexRef.current = '';
                if (mountedRef.current) setRunState('idle');
              }
            });
        }

        function run(force) {
          if (mutexRef.current) return; // buttons are disabled while busy; this guards same-tick double clicks
          startRun({ force, silent: false });
        }

        function save() {
          if (mutexRef.current) return;
          const sentDraft = draftRef.current;
          if (!sentDraft) return;
          if (!Array.isArray(sentDraft.sources) || !sentDraft.sources.length) {
            setSaveError(t('needSource'));
            return;
          }
          const sentRev = draftRevRef.current;
          mutexRef.current = 'save';
          setSaveState('saving');
          setSaveError('');
          setNotice('');
          const ctrl = new AbortController();
          saveAbortRef.current = ctrl;
          const patch = {
            enabled: sentDraft.enabled !== false,
            time: sentDraft.time,
            itemCount: Number(sentDraft.itemCount),
            newsCount: Number(sentDraft.newsCount),
            sources: sentDraft.sources,
            worldEnabled: sentDraft.worldEnabled !== false,
            worldTranslation: sentDraft.worldTranslation !== false,
            worldRssProxy: !!sentDraft.worldRssProxy,
            worldSources: Array.isArray(sentDraft.worldSources) ? sentDraft.worldSources : [],
            fontSize: fontSizeValue(sentDraft.fontSize),
            fontFamily: sentDraft.fontFamily || 'auto',
            focusTopics: String(sentDraft.focusTopics || '')
              .split(/[,，;；\n]/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 20),
          };
          if (String(sentDraft.zhihuSecret || '').trim()) patch.zhihuSecret = sentDraft.zhihuSecret.trim();
          apiPost('/config', patch, ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current) return;
              if (payload.status) adoptSnapshot(payload.status);
              const fresh = draftFromConfig(payload.config || (payload.status && payload.status.config) || {});
              setSaveError('');
              if (draftRevRef.current === sentRev) {
                putDraft(fresh, false);
                setNotice(t('saved'));
                setShowSettings(false);
              } else {
                // Keep every field the user changed while the save was in flight.
                const nowDraft = draftRef.current || sentDraft;
                const merged = { ...fresh };
                for (const key of Object.keys(merged)) {
                  if (JSON.stringify(nowDraft[key]) !== JSON.stringify(sentDraft[key])) merged[key] = nowDraft[key];
                }
                putDraft(merged, true);
                setNotice(t('savedDirty'));
              }
            })
            .catch((e) => {
              if (mountedRef.current) setSaveError(errorText(e));
            })
            .finally(() => {
              if (saveAbortRef.current === ctrl) {
                saveAbortRef.current = null;
                if (mutexRef.current === 'save') mutexRef.current = '';
                if (mountedRef.current) setSaveState('idle');
              }
            });
        }

        function deliveryIsPartial(delivery) {
          return !!(delivery && delivery.total && delivery.okCount < delivery.total);
        }

        // Same key the host stores for a digest: date | generatedAt | markdown length.
        // The client only resumes an idempotent operation when the viewed digest still is
        // the digest that operation was recorded for.
        function digestKeyOf(digest) {
          return `${(digest && digest.date) || ''}|${(digest && digest.generatedAt) || ''}|${String((digest && digest.markdown) || '').length}`;
        }

        function deliveryBelongsToView(st, digest) {
          if (!st || !digest) return false;
          const viewedDate = (digest.date || '') || selectedDateRef.current || '';
          if (st.deliveryDate && viewedDate && st.deliveryDate !== viewedDate) return false;
          if (st.deliveryDigestKey && st.deliveryDigestKey !== digestKeyOf(digest)) return false;
          return true;
        }

        function sendDelivery(operationId, dateOverride) {
          if (!mountedRef.current || mutexRef.current) return;
          const viewedDigest = data && data.digest;
          const date = dateOverride || (viewedDigest && viewedDigest.date) || selectedDateRef.current || '';
          mutexRef.current = 'deliver';
          setDeliverState('delivering');
          setDeliverError('');
          setNotice('');
          const ctrl = new AbortController();
          deliverAbortRef.current = ctrl;
          apiPost('/deliver', { operationId, date }, ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current) return;
              setDeliveryUnknown(null);
              if (payload.status) adoptSnapshot(payload.status);
              const delivery = payload.result && payload.result.delivery;
              lastDeliveryOpRef.current = deliveryIsPartial(delivery) ? { operationId, partial: true } : null;
              setNotice(t('delivered') + (delivery && delivery.total ? ` (${delivery.okCount}/${delivery.total})` : ''));
            })
            .catch((e) => {
              if (!mountedRef.current) return;
              if (e && e.definite) {
                // The server answered and reported a failure: retrying is a normal, safe action.
                setDeliverError(errorText(e));
              } else {
                // Timeout / lost response: the delivery may already have happened. Do not
                // present this as an ordinary failure that invites a blind re-delivery.
                setDeliveryUnknown({ operationId, date, message: errorText(e) });
              }
            })
            .finally(() => {
              if (deliverAbortRef.current === ctrl) {
                deliverAbortRef.current = null;
                if (mutexRef.current === 'deliver') mutexRef.current = '';
                if (mountedRef.current) setDeliverState('idle');
              }
            });
        }

        function deliver() {
          if (mutexRef.current || deliveryUnknown) return;
          if (!data || !data.digest) {
            setDeliverError(t('empty'));
            return;
          }
          if (!data.targetsCount) {
            setDeliverError(t('noTargets'));
            return;
          }
          // A partial delivery must be resumed with the same operation id: the host then
          // skips targets that already succeeded and only retries the failed ones. Never
          // start an ordinary new-id delivery while the latest result is partial.
          const st = (data && data.state) || {};
          let operationId = '';
          if (deliveryIsPartial(st.delivery) && deliveryBelongsToView(st, data.digest)) {
            operationId = st.deliveryOpId
              || (Array.isArray(st.deliveryOpIds) && st.deliveryOpIds.length
                ? st.deliveryOpIds[st.deliveryOpIds.length - 1]
                : '')
              || (lastDeliveryOpRef.current ? lastDeliveryOpRef.current.operationId : '')
              || '';
            if (!operationId) {
              setDeliverError(t('partialNeedsVerify'));
              return;
            }
          }
          sendDelivery(operationId || newOperationId());
        }

        function retryUnknownDelivery() {
          if (!deliveryUnknown || mutexRef.current || deliveryChecking) return;
          // Same operation id: the host returns the stored result or joins the in-flight
          // delivery instead of sending the digest out a second time.
          sendDelivery(deliveryUnknown.operationId, deliveryUnknown.date);
        }

        function checkDelivery() {
          if (!deliveryUnknown || mutexRef.current || deliveryChecking) return;
          const operationId = deliveryUnknown.operationId;
          if (deliverCheckAbortRef.current) { try { deliverCheckAbortRef.current.abort(); } catch { /* ignore */ } }
          const ctrl = new AbortController();
          deliverCheckAbortRef.current = ctrl;
          setDeliveryChecking(true);
          apiGet('/status', ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current || deliverCheckAbortRef.current !== ctrl) return;
              const st = (payload && payload.state) || {};
              const knownOps = Array.isArray(st.deliveryOpIds)
                ? st.deliveryOpIds
                : (st.deliveryOpId ? [st.deliveryOpId] : []);
              if (knownOps.includes(operationId)) {
                setData((prev) => prev ? {
                  ...prev,
                  state: { ...(prev.state || {}), ...st },
                  dates: Array.isArray(payload.dates) ? payload.dates : prev.dates,
                } : payload);
                setDeliveryUnknown(null);
                const d = st.delivery;
                if (d && d.ok) setNotice(t('delivered') + (d.total ? ` (${d.okCount}/${d.total})` : ''));
                else setDeliverError(t('deliverFailedConfirmed'));
              } else {
                setDeliveryUnknown((prev) => (prev ? { ...prev, message: t('deliverStillUnconfirmed') } : prev));
              }
            })
            .catch((e) => {
              if (!mountedRef.current || deliverCheckAbortRef.current !== ctrl) return;
              setDeliveryUnknown((prev) => (prev ? { ...prev, message: t('deliverCheckFailed') + errorText(e) } : prev));
            })
            .finally(() => {
              if (deliverCheckAbortRef.current === ctrl) {
                deliverCheckAbortRef.current = null;
                if (mountedRef.current) setDeliveryChecking(false);
              }
            });
        }

        function openPurgeDialog() {
          if (mutexRef.current) return;
          setConfirmPurge(true);
        }

        function cancelPurgeDialog() {
          setConfirmPurge(false);
        }

        function startPurge() {
          if (mutexRef.current) return;
          mutexRef.current = 'purge';
          // Clearing archives is an explicit deletion. Any read started before it must
          // not land afterwards and put a deleted digest / pre-purge config back.
          if (dateAbortRef.current) { try { dateAbortRef.current.abort(); } catch { /* ignore */ } }
          dateAbortRef.current = null;
          dateSeqRef.current += 1;
          setDateLoad({ loading: false, target: '', error: '' });
          if (statusAbortRef.current) { try { statusAbortRef.current.abort(); } catch { /* ignore */ } }
          statusAbortRef.current = null;
          statusSeqRef.current += 1;
          setPurgeState('purging');
          setPurgeError('');
          setNotice('');
          const ctrl = new AbortController();
          purgeAbortRef.current = ctrl;
          apiPost('/purge', { keepToday: true }, ctrl.signal)
            .then((payload) => {
              if (!mountedRef.current) return;
              dateIntentRef.current = 0; // the chosen archive may have just been deleted
              if (payload.status) adoptSnapshot(payload.status);
              const removed = (payload.result && Array.isArray(payload.result.removed))
                ? payload.result.removed
                : [];
              setNotice(`${t('purged')} ${removed.length}`);
            })
            .catch((e) => {
              if (mountedRef.current) setPurgeError(errorText(e));
            })
            .finally(() => {
              if (purgeAbortRef.current === ctrl) {
                purgeAbortRef.current = null;
                if (mutexRef.current === 'purge') mutexRef.current = '';
                if (mountedRef.current) setPurgeState('idle');
              }
            });
        }

        function onPurgeConfirm() {
          setConfirmPurge(false);
          startPurge();
        }

        function onDialogKeyDown(e) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setConfirmPurge(false);
            return;
          }
          if (e.key !== 'Tab') return;
          const root = purgeDialogRef.current;
          if (!root || typeof root.querySelectorAll !== 'function') return;
          const items = Array.prototype.slice.call(root.querySelectorAll(
            'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
          ));
          if (!items.length) { e.preventDefault(); return; }
          const first = items[0];
          const last = items[items.length - 1];
          const active = typeof document !== 'undefined' ? document.activeElement : null;
          if (e.shiftKey) {
            if (active === first || !root.contains(active)) { e.preventDefault(); last.focus(); }
          } else if (active === last || !root.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }

        // ---- lifecycle ----
        function autoRefresh() {
          if (!mountedRef.current) return;
          const now = Date.now();
          if (now - lastRefreshRef.current < 8000) return;
          lastRefreshRef.current = now;
          // Step 1: cached digest via /status so the panel never waits on a long run.
          loadStatus();
          // Step 2: background refresh, only when the single write slot is free.
          if (mutexRef.current) return;
          startRun({ force: true, silent: true });
        }

        React.useEffect(() => {
          mountedRef.current = true;
          autoRefresh();
          const onVisible = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') autoRefresh();
          };
          if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);
          return () => {
            mountedRef.current = false;
            if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
            lastRefreshRef.current = 0;
            for (const ref of [
              statusAbortRef, dateAbortRef, runAbortRef, saveAbortRef,
              deliverAbortRef, purgeAbortRef, deliverCheckAbortRef,
            ]) {
              const ctrl = ref.current;
              ref.current = null;
              if (ctrl) { try { ctrl.abort(); } catch { /* ignore */ } }
            }
            mutexRef.current = '';
          };
        }, []);

        // Green banners should not stay forever; they describe a finished action.
        React.useEffect(() => {
          if (!notice) return undefined;
          const timer = setTimeout(() => setNotice(''), 6000);
          return () => clearTimeout(timer);
        }, [notice]);

        // While the confirmation dialog is open, the page behind it is inert.
        React.useEffect(() => {
          const el = wrapRef.current;
          if (!el || typeof el.setAttribute !== 'function') return;
          try {
            if (confirmPurge) el.setAttribute('inert', '');
            else el.removeAttribute('inert');
          } catch { /* ignore */ }
        }, [confirmPurge]);

        // Focus goes to the safe choice on open and returns to the trigger on close.
        React.useEffect(() => {
          if (confirmPurge) {
            purgeDialogWasOpenRef.current = true;
            const el = purgeCancelRef.current;
            if (el && typeof el.focus === 'function') el.focus();
          } else if (purgeDialogWasOpenRef.current) {
            purgeDialogWasOpenRef.current = false;
            const el = purgeTriggerRef.current;
            if (el && typeof el.focus === 'function') el.focus();
          }
        }, [confirmPurge]);

        // ---- render ----
        const health = (data && data.digest && data.digest.sourceHealth) || (data && data.state && data.state.sourceHealth) || [];
        const dates = (data && data.dates) || [];
        const digest = data && data.digest;
        const st = (data && data.state) || {};
        const cfg = (data && data.config) || {};
        const enabled = cfg.enabled !== false;

        // Only one date line: the committed digest date, never a pending request target.
        const subBits = [];
        if (selectedDate) subBits.push(selectedDate);
        else if (data) subBits.push(String(data.today));

        const historyDates = dates.filter(Boolean);
        const datePicker = historyDates.length > 1
          ? h('select', {
              className: 'dn-select dn-date-select',
              'aria-label': t('history'),
              'aria-busy': dateLoad.loading ? 'true' : undefined,
              value: dateLoad.loading ? dateLoad.target : selectedDate,
              onChange: (e) => loadDate(e.target.value),
            }, historyDates.map((d) => h('option', { key: d, value: d }, d)))
          : null;

        const viewButton = (key, label) => h('button', {
          type: 'button',
          className: 'dn-btn' + (view === key ? ' dn-active' : ''),
          'aria-pressed': view === key ? 'true' : 'false',
          onClick: () => setView(key),
        }, label);

        const deliverTitle = deliveryUnknown ? t('deliverUnknownShort')
          : data && !data.targetsCount ? t('noTargets') : busy ? busyHint : '';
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
            h('button', {
              type: 'button', className: 'dn-btn',
              'aria-expanded': showSettings ? 'true' : 'false',
              'aria-controls': 'dn-settings-panel',
              onClick: () => setShowSettings((v) => !v),
            }, t('settings')),
            h('button', {
              type: 'button', className: 'dn-btn', onClick: deliver,
              disabled: busy || !data || !digest || !data.targetsCount || !!deliveryUnknown || deliveryChecking,
              title: deliverTitle,
            }, deliveryUnknown ? t('deliverUnknownShort') : deliverState === 'delivering' ? t('delivering') : t('redeliver')),
            h('button', {
              type: 'button', className: 'dn-btn dn-primary', onClick: () => run(true), disabled: busy,
              title: busy ? busyHint : '',
            }, runState === 'running' ? t('generating') : t('refresh'))));

        const failedRun = st.lastStatus === 'failed' && st.lastError
          ? h('div', { key: 'fail', className: 'dn-alert dn-error', role: 'alert' },
              t('lastFailed') + ': ' + st.lastError)
          : null;
        const deliveryFail = st.delivery && st.delivery.total && st.delivery.okCount < st.delivery.total
          ? h('div', { key: 'dfail', className: 'dn-alert dn-error', role: 'alert' },
              t('deliverPartial') + ': ' +
                (st.delivery.results || []).filter((r) => !r.ok)
                  .map((r) => `${r.type}${r.error ? t('parenOpen') + r.error + t('parenClose') : ''}`)
                  .join(t('listSep')))
          : null;

        const alertActions = (key, tone, message, actions) => h('div', {
          key, className: 'dn-alert ' + tone, role: 'alert',
        },
          h('div', null, message),
          h('div', { className: 'dn-alert-actions' }, actions.filter(Boolean)));

        const alerts = [];
        if (statusError && data) {
          alerts.push(alertActions('statusErr', 'dn-error', t('loadFailed') + statusError, [
            h('button', {
              key: 'r', type: 'button', className: 'dn-btn', onClick: retryLoad,
              disabled: statusPhase === 'loading',
            }, t('retry')),
          ]));
        }
        if (runError) {
          alerts.push(alertActions('runErr', 'dn-error', t('refreshFailed') + runError, [
            h('button', {
              key: 'r', type: 'button', className: 'dn-btn', onClick: () => run(true), disabled: busy,
            }, t('retry')),
          ]));
        }
        if (saveError) {
          alerts.push(h('div', { key: 'saveErr', className: 'dn-alert dn-error', role: 'alert' }, t('failed') + saveError));
        }
        if (deliverError) {
          alerts.push(h('div', { key: 'deliverErr', className: 'dn-alert dn-error', role: 'alert' }, t('failed') + deliverError));
        }
        if (purgeError) {
          alerts.push(h('div', { key: 'purgeErr', className: 'dn-alert dn-error', role: 'alert' }, t('failed') + purgeError));
        }
        if (deliveryUnknown) {
          alerts.push(alertActions('deliverUnknown', 'dn-error',
            h('div', null,
              h('strong', null, t('deliverUnknown')),
              h('div', null, deliveryUnknown.message || '')),
            [
              h('button', {
                key: 'check', type: 'button', className: 'dn-btn', onClick: checkDelivery,
                disabled: deliveryChecking || busy,
              }, deliveryChecking ? t('checking') : t('checkDelivery')),
              h('button', {
                key: 'same', type: 'button', className: 'dn-btn dn-primary', onClick: retryUnknownDelivery,
                disabled: deliveryChecking || busy,
                title: t('deliverRetrySameHint'),
              }, t('deliverRetrySame')),
            ]));
        }
        if (dateLoad.error) {
          alerts.push(alertActions('dateErr', 'dn-error',
            t('dateLoadFailed') + ' ' + dateLoad.target + ': ' + dateLoad.error,
            [
              h('button', {
                key: 'r', type: 'button', className: 'dn-btn', onClick: retryDate,
                disabled: dateLoad.loading,
              }, t('retry')),
            ]));
        }
        if (failedRun) alerts.push(failedRun);
        if (deliveryFail) alerts.push(deliveryFail);
        if (notice) alerts.push(h('div', { key: 'ok', className: 'dn-alert dn-ok', role: 'status' }, notice));

        const settingsNode = showSettings && data && draft
          ? h(Settings, {
              data, draft, onDraftChange: changeDraft,
              onSave: save, onPurge: openPurgeDialog,
              busy, busyHint,
              saving: saveState === 'saving', purging: purgeState === 'purging',
              t, purgeTriggerRef,
            })
          : null;

        const chipsNode = h('div', { className: 'dn-chips' },
          health.map((hItem) => {
            const stateLabel = !hItem.ok
              ? t('pillErr') + (hItem.error ? ': ' + hItem.error : '')
              : hItem.stale ? t('pillWarn') : t('pillOk');
            const count = hItem.count ? ' ' + hItem.count : '';
            const detail = hItem.error || hItem.note || '';
            const dot = h('span', {
              className: 'dn-dot ' + (!hItem.ok ? 'err' : hItem.stale ? 'warn' : 'ok'),
              'aria-hidden': true,
            });
            if (!detail) {
              return h('span', { key: hItem.id, className: 'dn-chip' },
                dot, `${hItem.name}${count} ${stateLabel}`);
            }
            return h('details', { key: hItem.id, className: 'dn-chip dn-chip-details' },
              h('summary', {
                className: 'dn-chip-summary',
                'aria-label': `${hItem.name}${count} ${stateLabel}: ${detail}`,
              }, dot, `${hItem.name}${count} ${hItem.ok ? (hItem.stale ? t('pillWarn') : t('pillOk')) : t('pillErr')}`),
              h('span', { className: 'dn-chip-detail' }, detail));
          }));

        const barNotes = [];
        if (dateLoad.loading) barNotes.push(h('span', { key: 'dl' }, t('loadingDate') + ' ' + dateLoad.target));
        if (busy) barNotes.push(h('span', { key: 'busy' }, busyHint));
        const barNode = h('div', { className: 'dn-bar' },
          chipsNode,
          barNotes.length ? h('div', { className: 'dn-bar-notes', role: 'status' }, barNotes) : null);

        let bodyNode;
        if (!data) {
          if (statusPhase === 'error') {
            bodyNode = h('div', { className: 'dn-paper' },
              h('p', { className: 'dn-muted', role: 'alert' }, t('loadFailed') + statusError),
              h('button', {
                type: 'button', className: 'dn-btn', onClick: retryLoad,
                disabled: statusPhase === 'loading',
              }, t('retry')));
          } else {
            bodyNode = h('div', {
              className: 'dn-paper dn-muted', role: 'status', 'aria-busy': 'true',
            }, t('loading'));
          }
        } else if (!digest) {
          bodyNode = h('article', { className: 'dn-paper' },
            h('p', { className: 'dn-muted' }, t('empty')));
        } else if (view === 'md') {
          bodyNode = h('article', { className: 'dn-paper', 'aria-busy': dateLoad.loading ? 'true' : undefined },
            renderMarkdown(digest.markdown));
        } else {
          bodyNode = h('div', { className: 'dn-board', 'aria-busy': dateLoad.loading ? 'true' : undefined },
            h(FusedBoard, { digest, t }),
            // The ticker sits at the bottom edge: it never pushes the ranked list down.
            h(Ticker, { items: Array.isArray(digest.fused) ? digest.fused : [], t }));
        }

        // Font size/family are user settings: preview them from the draft while the
        // settings panel is open, otherwise use what the host has persisted.
        const fontSource = showSettings && draft ? draft : cfg;
        const rootStyle = {};
        const fsPx = fontSizeValue(fontSource && fontSource.fontSize);
        if (fsPx) rootStyle['--dn-fs'] = `${fsPx}px`; // 0 = follow the host font size
        const familyCss = FONT_FAMILIES[fontSource && fontSource.fontFamily] || '';
        if (familyCss) rootStyle.fontFamily = familyCss;

        const purgeDialog = confirmPurge
          ? h('div', { className: 'dn-modal' },
              h('div', {
                className: 'dn-dialog',
                role: 'alertdialog',
                'aria-modal': 'true',
                'aria-labelledby': 'dn-purge-title',
                'aria-describedby': 'dn-purge-desc',
                ref: purgeDialogRef,
                onKeyDown: onDialogKeyDown,
              },
                h('h2', { id: 'dn-purge-title', className: 'dn-dialog-title' }, t('purgeDialogTitle')),
                h('p', { id: 'dn-purge-desc', className: 'dn-dialog-text' }, t('purgeConfirm')),
                h('div', { className: 'dn-dialog-actions' },
                  h('button', {
                    type: 'button', className: 'dn-btn', ref: purgeCancelRef,
                    onClick: cancelPurgeDialog,
                  }, t('cancel')),
                  h('button', {
                    type: 'button', className: 'dn-btn dn-danger', onClick: onPurgeConfirm,
                  }, t('purgeConfirmAction')))))
          : null;

        return h('div', { className: 'dn-root', style: rootStyle },
          h('style', null, CSS),
          h('div', {
            className: 'dn-wrap',
            ref: wrapRef,
            'aria-hidden': confirmPurge ? 'true' : undefined,
            'aria-busy': (statusPhase === 'loading' || dateLoad.loading || busy) ? 'true' : undefined,
          }, header, alerts, settingsNode, barNode, bodyNode),
          purgeDialog);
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
