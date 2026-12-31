# dsh-daily-news · 此刻热点

DeepSeek Harness（DSH）热点速报插件：编辑部跑马灯大屏风格的中文热点看板。每次打开侧栏「此刻热点」面板都会强制拉取最新新闻，也可在对话里用工具获取、通过 webhook / Server酱 / Bark 推送到手机；另支持每日定时自动生成。

**新闻源**：默认零密钥的 60s API 中文热榜（知乎/百度/微博 + 每日60秒要闻）+ 可选知乎官方搜索，再加 **25 个国际源**（BBC World、Guardian、NPR、France 24、DW、Euronews、CBC、NYT、Washington Post、WSJ、Le Monde、UN News、Korea Herald、CNBC、Al Jazeera、SCMP、Nikkei Asia、Kyiv Independent 等公开 RSS；Reuters 与 AP 走 Google News 站点搜索源）。直连被墙的源可**可选**走 [WorldMonitor 公共 RSS 代理](https://api.worldmonitor.app/api/rss-proxy) 再试一次（`worldRssProxy`，默认关）。国内外新闻**融合成一张榜**（前 20 条），国际标题自动翻成中文：优先用宿主 `ctx.translator`（Google/Bing 匿名路由，**零 API key**），宿主没有翻译服务时自动走 MyMemory 免费接口，仍然失败就保留英文原文并如实提示——任何情况下面板都不会空白。

**默认零密钥开箱即用**：新闻源默认来自公开的 [60s API](https://github.com/vikiboss/60s)（知乎热榜、百度热搜、微博热搜、每日 60 秒要闻）。**可选增强**：配置你自己的知乎官方搜索 Access Secret 后，额外追加知乎搜索结果（标题、摘要、赞同/评论数、原文链接）。

## 功能

- **一张融合榜**：国内热榜、国际媒体、每日要闻合并为**前 20 条**统一排名（每 5 条插入 1 条国际新闻 + 1 条要闻，读起来是混合资讯流而非三段拼接）；关注词命中的条目置顶并带 `〔关注〕` 徽标。
- **新闻编辑部大屏 UI**：侧栏面板以「编号榜单 + 底部跑马灯快讯条」的编辑部看板样式呈现；在宽高足够的窗口里是固定舞台、榜单内部滚动，**矮窗或窄面板自动改为整页可滚动**，不会裁掉操作区或正文；字号跟宿主并可自行调大、有 12px 可读下限，长标题不换行、鼠标移上去自动跑马显示全称（`prefers-reduced-motion` 时改为静态换行/横向滚动）；底部快讯条自动滚动（时长随条目数调整），悬停/聚焦即暂停；忙时显示抓取进度，支持「大屏视图 / 文稿视图」切换。
- **进入即刷新（但不打扰）**：每次打开「此刻热点」面板都会在后台重新抓取最新新闻（8 秒内重复进入会复用结果、有请求在跑时不会叠加），**这一路径不推送**任何 webhook / Server酱 / Bark——只有到达每日定时时刻、或你在对话里显式调用 `daily_news` 工具时才会投递；刷新失败时自动回退到上一次成功生成的速报。

- **每日定时**：默认每天 08:00（本地时间，可用 `timezone` 指定 `UTC+8` 等）生成；可改时间。
- **开机补跑**：当天错过定时时刻（机器休眠/DSH 未运行），启动后 20 秒内检查并补跑；失败后当天不重复空转，面板「刷新新闻」可重试。
- **多源聚合 + 去重**：跨源标题归一化 + 二元组相似度去重，同一事件合并来源标签。
- **失败降级**：公共 60s 实例限流严格（HTTP 429），插件自动按 `Retry-After` 重试一次；仍失败则使用本地缓存并在速报底部如实标注失败源；源码全部失败时也照常产出说明页，不丢期。
- **缓存**：每个源抓取的原始响应缓存在状态目录，供限流/断网时降级使用。
- **侧栏面板**：侧栏「此刻热点」入口 → 打开即先显示已存速报、再在后台刷新最新热点；可查看今日/历史速报、源健康状态、刷新新闻、重投，以及时间/条数/启用源/知乎密钥设置。
- **对话工具 `daily_news`**：`run` / `redo` / `status` / `deliver` 四个动作。默认开启；`agentTool: false` 可关闭（节省每会话约 90 token 的工具清单）。
- **可选投递**：通用 webhook（POST JSON）、Server酱、Bark，任一成功即算送达；部分失败后重试沿用同一投递编号，只续投失败渠道，不重发已成功渠道。`/run` 与 `/deliver` 共用同一投递队列。
- **国际源可按需勾选**：设置里单独多选 25 家国际媒体（留空 = 全部），跨源去重、按新鲜度过滤旧闻（默认 96 小时）、自动中文翻译（主标题中文、副行英文原文）；被墙/超时的源进入 2 小时冷却并复用缓存，失败源如实提示，不编造。
- **被墙源可选代理**：开启 `worldRssProxy` 后，直连失败的源会先尝试 [WorldMonitor 公共 RSS 代理](https://api.worldmonitor.app/api/rss-proxy)（Vercel 边缘出口，428 主机白名单）再回落 Google News；代理主机独立 2 秒起步退避，不挤占出版商自己的限流学习。默认关闭——代理本身也是第三方服务，本机到 `api.worldmonitor.app` 不通时开了也走不通，此时仍由 Google News 兜底。
- **自定义关注话题**：设置里填 `G20`、`珠海航展`、`俄乌冲突`、`阿拉伯半岛` 等（逗号或换行分隔，最多 20 个），命中标题/副标题即加权置顶并打徽标。
- **自适应节流（按源学限流）**：每个主机单独记一份「学到的手速」——遇到 429/403/503 就把请求间隔按 1.8 倍往上抬、并遵守 `Retry-After` 把该主机停车（最长 20 分钟），成功后每次刷新再把间隔往回调 15%，回到底噪为止。学习结果写进 `cache/rate-limit.json`，重启后继续生效；被停车的主机本轮直接用缓存出稿，如实标注「限流冷却 N 秒（学习间隔 X 秒）」，不会再硬撞接口。
- **字号与字体可调**：设置里选字体（跟随界面 / 黑体 / 宋体 / 等宽）与字号（跟宿主字号，或 11–20px 自定义），改设置面板里的值即刻预览，保存后长期生效。
- **清除历史速报**：设置里一键删除除今天以外的历史速报（含 `.json` 与 `.md`），保留今天避免面板立刻空白；日期下拉在只剩一天时自动隐藏。
- **本地、无遥测**：新闻与状态只存在本机 `$DSH_HOME/daily-news`，不上报任何使用数据。

## 更新日志

### 0.4.1 — 2026-12-31

- **国际源 21 → 25**：新增 Al Jazeera、SCMP、Nikkei Asia（官方 RSS + Google News 兜底）与 Kyiv Independent（官方 feed 已失效，直接走 Google News）；本机直连不通时自动落 Google News，条目照常呈现并译中。
- **被墙源可选代理（默认关）**：`worldRssProxy` 开启后，直连失败的源先走 WorldMonitor 公共 RSS 代理再回落 Google News；代理主机独立 2 秒起步退避。面板源状态标「（代理）」，设置项与面板开关均已就位。
- **brief 缺失兜底**：国内 60s 要闻抓不到但有国际条目时，插入一条「国际要闻」占位行，融合榜不再整块缺失。
- **兼容性**：`engines.dsh` 由 `^0.3.0-rc.3` 放宽为 `>=0.3.0-rc.3`，DSH `0.4.x`（含 rc）不再判为不兼容。

### 0.4.0 — 2026-12-25

- **稳定性与数据安全**：设置草稿不再被后台刷新覆盖；保存期间的新输入保留；日期切换/失败不会卡住写入；初次加载失败、历史读失败都有可达的错误与重试；投递超时/网关错误进入“结果未确认”并可对账；同一次投递部分失败后只续投失败目标；清历史会作废在途读取，不会复活已删归档。
- **可访问性与统一设计基线**：只使用 DSH 公开主题 token；状态色不再直接充当正文色；字号默认跟随宿主并设 12px 可读下限；ticker 装饰副本不再进入 Tab/读屏，减弱动效覆盖完整；设置表单分组、展开状态、按钮类型齐全；清历史使用带焦点归还的确认对话框。
- **窗口适配**：窄窗/矮窗自动解除固定舞台、允许整页滚动，宽屏保留编辑部大屏签名。
- **测试**：离线 56 项 node:test + fusion 6 项断言全过。

## 安装

插件发布到 npm 后：

```bash
dsh plugin --profile desktop add dsh-daily-news
```

本地目录安装：把本仓库目录放到固定位置，在 DSH 的 **Plugins → Add plugin** 选择该目录；或在支持 `plugin_manager` 的会话中安装该目录的绝对路径。装完重启/重载 profile，侧栏即出现「此刻热点」。

兼容性：`0.4.1` 起 `engines.dsh` 为 `>=0.3.0-rc.3`，DSH `0.3.x` 与 `0.4.x`（含 rc）均可加载；`0.3.1` 及更早版本要求 `^0.3.0-rc.3`。

## 使用

1. 侧栏点「此刻热点」打开面板（每次打开都会自动刷新最新新闻）。
2. 打开面板即先显示已存速报，随后自动在后台刷新（约 10–20 秒，源请求有间隔限流）；也可随时点「刷新新闻」手动更新。
3. 「设置」里可改：每日时间、榜单条数（3–30）、要闻条数（0–15）、启用的中文源、国际源多选、关注话题、自动翻译开关、知乎 Access Secret（可选）。
4. 标题行点击跳转原文；顶部可在「大屏视图 / 文稿视图」之间切换，右侧日期下拉可回看历史速报。
5. 对话里也可以直接说「用 daily_news 生成今天的新闻速报」。

### 被限流了怎么办

插件会自己退让，你要做的只有两件事：

1. **等**。被停车的主机在冷却期内直接走缓存，面板顶部源状态会写「限流冷却 N 秒」；到点自动恢复。
2. **换自己的源**。公共 60s 实例是全站共享额度，人多时怎么退让都不够快。自部署 [60s](https://github.com/vikiboss/60s) 后把 `baseUrl` 指向自建实例，学习到的间隔会自动回落（每次成功 −15%），不需要手动清缓存。

想立刻重来一次，删掉 `$DSH_HOME/daily-news/cache/rate-limit.json` 即可（会把学到的所有节流记录清零）。

### 知乎官方搜索（可选增强）

默认源不需要任何密钥。若想追加知乎官方搜索 API 的深度结果（标题、摘要、赞同/评论数）：

1. 前往 <https://developer.zhihu.com/profile> 登录并完成实名认证，申请获取 Access Secret。
2. 任选其一配置：
   - 在面板「设置 → 知乎 Access Secret」填入并保存（保存在本机 `$DSH_HOME/daily-news/panel-config.json`，面板不会回显明文）；
   - 或设置环境变量 `ZHIHU_ACCESS_SECRET`（适合不想把密钥写进文件的场景）；
   - 或在 `$DSH_HOME/daily-news/panel-config.json` 中加 `"zhihuSecret": "..."`（不推荐明文）。
3. 保存后下次生成即生效。只保留当天发布/编辑的知乎条目；可选配置 `zhihuQueries`（默认 `["今日热点"]`）与 `zhihuCount`。

不配置时该源自动跳过，速报底部不会出现知乎搜索项。

## 配置

基础项可在面板里改（保存到 `$DSH_HOME/daily-news/panel-config.json`，只记录你实际改过的键）。其余项可直接写进同一个 `panel-config.json`（面板保存不会覆盖你手写的额外键；手写修改后需重启/重载插件生效，面板保存过的键优先于 profile 配置）：

| 键 | 默认 | 说明 |
|---|---|---|
| `enabled` | `true` | 是否启用每日定时 |
| `time` | `"08:00"` | 每日生成时间 HH:MM |
| `timezone` | `""` | `""` 用宿主本地时区；或 `UTC+8`、`UTC-5`、`UTC+5:30` |
| `itemCount` | `20` | 融合榜单条数 3–30（国内外 + 要闻统一排名） |
| `newsCount` | `8` | 「今日要闻」（60 秒简报）条数上限 0–15 |
| `sources` | `["60s","zhihu","baidu","weibo"]` | 启用的源；可选 `60s`(每日60秒)、`zhihu`(知乎热榜)、`baidu`(百度热搜)、`weibo`(微博热搜)、`toutiao`(今日头条)、`douyin`(抖音热榜) |
| `baseUrl` | `"https://60s-api.viki.moe"` | 60s API 地址；公共实例限流严格，可自部署 [60s](https://github.com/vikiboss/60s) 后改成自己的地址 |
| `cacheMinutes` | `360` | 源缓存有效期（分钟） |
| `requestGapMs` | `3000` | 连续请求 60s API 的间隔（毫秒），用于避开公共实例限流；自部署实例可调小 |
| `zhihuSecret` | `""` | 知乎官方搜索 Access Secret（可选；配置值优先，未配置时回退环境变量 `ZHIHU_ACCESS_SECRET`） |
| `zhihuQueries` | `["今日热点"]` | 知乎搜索查询词，最多 5 个 |
| `zhihuCount` | `5` | 知乎搜索合并后最多条数 1–10 |
| `zhihuBaseUrl` | `"https://developer.zhihu.com"` | 知乎开放平台 API 地址 |
| `worldEnabled` | `true` | 是否抓取国际媒体源 |
| `worldMaxAgeHours` | `96` | 国际新闻新鲜度窗口（小时），旧闻自动过滤 |
| `worldPerFeed` | `6` | 每个国际源最多取几条 |
| `worldRequestGapMs` | `250` | 国际源请求间隔（毫秒），避免触发限流 |
| `worldTranslation` | `true` | 是否把国际标题译成中文：宿主 `ctx.translator` → MyMemory 免费接口 → 保留原文（译文按标题缓存在状态目录，避免重复消耗免费额度） |
| `worldRssProxy` | `false` | 直连失败时先走 [WorldMonitor 公共 RSS 代理](https://api.worldmonitor.app/api/rss-proxy)（428 主机白名单，Vercel 边缘出口），再回落 Google News；代理主机独立 2 秒起步退避。默认关 |
| `worldSources` | `[]` | 启用的国际源 id 列表，留空 = 全部 25 家（如 `["bbc","reuters","unnews"]`） |
| `focusTopics` | `[]` | 关注话题，命中标题/副标题即加权置顶，最多 20 个 |
| `fontSize` | `0` | 面板阅读字号：`0` = 跟随宿主字号；也可设 11–20（px）。派生小字有 12px 下限 |
| `fontFamily` | `"auto"` | 面板字体：`auto`(跟随界面)、`sans`(黑体)、`serif`(宋体)、`mono`(等宽) |
| `stateDir` | `$DSH_HOME/daily-news` | 状态/速报/缓存目录 |
| `agentTool` | `true` | 是否注册 `daily_news` 对话工具 |
| `targets` | `[]` | 投递目标数组，见下 |

`$DSH_HOME` 未设置时默认 `~/.dsh`。

### 投递目标（可选）

在 `$DSH_HOME/daily-news/panel-config.json` 中加入 `targets`，例如：

```json
{
  "targets": [
    { "type": "webhook", "url": "https://example.com/news-hook" },
    { "type": "serverchan", "key": "SCT开头的SendKey" },
    { "type": "bark", "server": "https://api.day.app", "key": "你的BarkKey" }
  ]
}
```

- `webhook`：POST `{"title","date","markdown","content"}` 到 `url`。
- `serverchan`：使用 `key`（或自定义 `url` 覆盖）走 Server酱 `sctapi.ftqq.com`。
- `bark`：使用 `key` + `server`（默认 `https://api.day.app`）或自定义 `url`。

至少一个成功即算送达；单个失败不影响速报保存，结果显示在面板状态与 `daily_news` 的 `deliver` 返回值中。注意 `panel-config.json` 中的密钥是明文，请自行保护文件权限。

## 数据目录

`$DSH_HOME/daily-news/`：

```
state.json            最近一次运行状态、源健康、投递结果
digests/YYYY-MM-DD.json / .md   每日速报存档
cache/<source>.json   各源最近一次原始响应
cache/rate-limit.json 每个主机学到的手速与停车时间
panel-config.json     面板设置与手写扩展配置
```

## 隐私与边界

- 不发送任何遥测；除你自行配置的 webhook / Server酱 / Bark 投递外，数据只在本机。
- 国际新闻翻译会把**标题文本**发给翻译方：宿主有 `translator` 服务时走宿主配置的提供方，否则走 MyMemory 公共接口（`api.mymemory.translated.net`）。只发标题、不发正文；译文按标题缓存在本机状态目录，免费接口每天最多用 4500 字符（单次刷新最多 1600 字符）、超了自动停手并提示「翻译暂不可用，显示英文原文」，不会静默乱译。不想外发就关掉 `worldTranslation`（保留英文原文）。
- 新闻来自第三方公开接口（60s API / 知乎开放平台）。内容准确性、时效由源决定，速报底部已标注仅作资讯线索，请点原文核实。
- 公共 60s 实例限流严格（实测连续请求约 2 次即 429），默认源请求间隔 3 秒并遵守 `Retry-After`；长时间高频手动刷新仍可能触发限流，此时走缓存降级。**推荐自部署 60s API** 并将 `baseUrl` 指向自建实例以获得稳定体验。
- 知乎官方搜索需要每个用户自己实名认证申请 Access Secret；不配置不影响默认功能。
- 仅支持在 DSH 进程运行期间定时（宿主 20 秒心跳）；不运行 DSH 时依赖下次启动后的当天补跑。

## 开发与测试

```bash
npm test                  # unit/world/apply/ratelimit/ui/ui-state/delivery 共 56 项 + fusion（6）
node test/smoke.mjs       # 真实源冒烟（需可访问 60s API / 可选 ZHIHU_ACCESS_SECRET）
node test/rerun-live.mjs  # 用真实网络跑一次完整速报（含国际源与翻译），写入 $DSH_HOME/daily-news
```

无运行时依赖（Node 22+ 自带 fetch），无需安装依赖或构建。

## English

Scheduled Chinese hot-topic digest plugin for DeepSeek Harness. Default sources are free, keyless 60s API endpoints (Zhihu hot list, Baidu hot search, Weibo hot search, daily 60s brief). An optional Zhihu official search Access Secret adds deeper results. Features: daily schedule with same-day catch-up, cross-source dedupe, cached fallback with honest source health, sidebar **Current hotspots** board that refreshes on open, the `daily_news` chat tool, and optional webhook / ServerChan / Bark delivery. No telemetry; state lives in `$DSH_HOME/daily-news`. See the Chinese sections above for configuration.

## License

MIT

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
