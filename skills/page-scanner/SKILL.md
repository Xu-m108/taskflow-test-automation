---
name: Page Structure Scanner
description: 在编写 E2E 测试之前扫描 Web 页面结构：用 Playwright 打开指定页面/场景，提取区域、标题、交互元素、弹窗、提示状态、触发的 API 与推荐定位（testid / role+name / label / placeholder / id），识别弱定位与缺少可访问名称的元素，输出 page-map.json / page-map.md 与截图，供 E2E 测试编写、可访问性改进与 testid 补充使用。当用户要求“扫描页面结构 / 页面侦察 / 分析页面元素与定位 / 为 E2E 准备页面地图”时使用。
---

# 页面结构扫描（Page Scanner）

独立于测试代码生成 Skill 的**页面侦察工具**：在写 E2E 测试前，把“页面实际长什么样、元素怎么定位、会调哪些 API、缺哪些稳定锚点”调查清楚，输出可复用的页面地图（`page-map.json` / `page-map.md` / 截图）与人工补充记录。

本 Skill **只负责页面结构扫描与分析**，不生成完整测试用例/测试代码（后续交给测试编写流程或 `test-code-generator` Skill）。

## 核心规则

1. **只扫描你有授权的本地 / 测试 / 预发环境**；不扫描生产环境、不采集真实用户数据。
2. **不做全站爬取、不保存整页 DOM**：只扫描关键页面/旅程与本次新增/改动区域；自动扫描默认只执行显式声明的动作（`scan-plan.json` 的 `actions`），不点删除/提交订单/支付等有副作用的操作（除非是测试环境里明确需要打开的弹窗/面板，如“新建任务”）。
3. **只记录稳定定位契约**：`data-testid`（以及 `data-test`/`data-qa`/`data-cy`）/ `role + 可访问名称` / `label` / `placeholder` / `id`；不把测试绑定到 DOM 层级、`nth-child` 或组件库内部 class，不提交 `codegen` 生成的脆弱代码。
4. **不存敏感信息**：不写密码、token、Cookie、真实用户正文；`scan plan` 不内嵌凭据，登录态用 `storageState` 文件；scanner 只记录请求的 `method / path / status`，不记录请求体/响应体。
5. **输出目录按范围区分**：建议 `page-scans/<需求标题或页面集合>/`（含 `scan-plan.json`、`page-map.json`、`page-map.md`、`screenshots/` 及人工 `notes.md`）；不修改业务源码。
6. **自动结果 + 人工复核**：脚本推荐定位只是起点；要人工核对关键旅程、状态、造数/reset、权限与业务语境。发现弱定位/缺少可访问名称时，列出需要开发补 `data-testid` / `aria-label` / `label` 的清单。
7. **不凭想象扫描**：读现有 E2E、helpers、Page Object、组件源码/路由，能复用已有页面知识的先复用，只为新增/改动页面做侦察；页面还未实现（test-first）时先约定定位/可访问性契约，实现后再扫。

## 需要的前置条件

- 目标项目已安装 Playwright（`@playwright/test` 或 `playwright`）；脚本会从**当前工作目录**解析依赖，所以请在项目根目录运行。
- 被测应用已启动（本地或测试环境 URL 可访问）；若需要登录态，准备 Playwright `storageState` 文件（不要用真实生产账号）。
- 明确：要扫哪些页面/场景、哪些视口（桌面 / 390px 移动端）、输出目录。
- 若只是做 API 测试，不需要页面扫描。

## 工作流程

### 第 1 步：明确范围与安全边界

- 环境：`local / test` URL；确认不是生产域名。
- 页面/场景清单：本次需求涉及的核心旅程 + 空/错/加载/弹窗等关键状态；不要扫全站。
- 视口：默认桌面 1440×900；需要移动端时加 390×844。
- 登录态：需要时用 `--storage-state` 或 scan plan 的 `storageState` 指向测试账号的 state 文件；不把凭据写进 plan。
- 输出目录：`page-scans/<需求标题或页面集合>/`。

### 第 2 步：写扫描计划（scan-plan.json）

从 `templates/scan-plan.template.json` 复制一份到 `page-scans/<范围>/scan-plan.json`：

```json
{
  "baseUrl": "http://127.0.0.1:3000",
  "channel": "chrome",
  "locale": "zh-CN",
  "maxElements": 150,
  "screenshots": true,
  "viewports": [
    { "name": "desktop", "width": 1440, "height": 900 },
    { "name": "mobile", "width": 390, "height": 844 }
  ],
  "pages": [
    {
      "name": "home",
      "path": "/",
      "waitFor": { "role": "heading", "level": 1 },
      "notes": "首页默认状态"
    },
    {
      "name": "new-task-dialog",
      "path": "/",
      "actions": [
        { "click": { "role": "button", "name": "新建任务", "exact": true } },
        { "waitFor": { "role": "dialog", "name": "新建任务" } }
      ],
      "notes": "打开新建任务弹窗后的结构"
    }
  ]
}
```

**页面字段**：`name`、`path` 或 `url`、`waitFor`（可选，等待某个元素可见）、`actions`（可选，默认只打开该 URL）、`scrollToBottom`（可选，懒加载/长列表时先滚动到底再采样）、`notes`。

**动作 DSL（`actions`）**：

| 动作 | 写法 | 说明 |
| --- | --- | --- |
| 点击 | `{ "click": <target> }` | 只做打开弹窗/面板/切换视图等无破坏动作 |
| 填写 | `{ "fill": <target>, "value": "文本" }` | 扫描表单校验/预览状态时可填测试值 |
| 选择 | `{ "select": <target>, "value": "optionValue" }` | 下拉选择 |
| 勾选 / 取消 | `{ "check": <target> }` / `{ "uncheck": <target> }` | 复选框/单选框 |
| 按键 | `{ "press": "Escape" }` 或 `{ "press": { "target": <target>, "key": "Enter" } }` | 关闭弹窗、提交 |
| 等待出现 | `{ "waitFor": <target> }` | 等某元素可见 |
| 等待 | `{ "wait": 500 }` | 仅在动画/轮询时少量使用（≤5000ms） |
| 跳转 | `{ "goto": "/path" }` | 场景中途跳转 |

**target 写法**（优先稳定契约）：

```json
{ "testid": "task-form-submit" }
{ "role": "button", "name": "新建任务", "exact": true }
{ "label": "任务标题" }
{ "placeholder": "搜索任务标题或备注…" }
{ "text": "保存", "exact": true }
{ "role": "button", "name": "删除", "within": { "role": "dialog", "name": "删除任务" } }
```

- 需要限定在弹窗/行内时用 `within`；
- 避免在 scan plan 里写长 CSS 链或 `nth-child`（除非临时用于打开某个无稳定锚点的控件，并在 notes 标注需补 testid）。

### 第 3 步：运行扫描

```bash
# 在目标项目根目录（已安装 Playwright 且应用已启动）
node <skill_dir>/scripts/scan_page.mjs \
  --config page-scans/<范围>/scan-plan.json \
  --out-dir page-scans/<范围>

# 或快速扫描单个 URL
node <skill_dir>/scripts/scan_page.mjs \
  --url http://127.0.0.1:3000/ \
  --out-dir page-scans/quick-home

# 需要登录态时
node <skill_dir>/scripts/scan_page.mjs \
  --config page-scans/<范围>/scan-plan.json \
  --out-dir page-scans/<范围> \
  --storage-state test-results/auth/admin.json
```

常用参数：`--channel chrome|chromium|msedge`（默认 chrome，启动失败自动回退默认 Chromium）、`--headed`（有头观察）、`--viewport 1440x900`（配合 `--url`）、`--no-screenshots`、`--name`（单页场景名）。完整选项见 `node scripts/scan_page.mjs --help`。

产物：

```text
page-scans/<范围>/
├── scan-plan.json          # 你的扫描计划（建议保留，可重跑）
├── page-map.json           # 结构化页面地图（元素/定位/统计/API/ariaSnapshot）
├── page-map.md             # 可读报告（按场景列出关键元素、定位建议、弹窗、提示、API、需关注项）
└── screenshots/            # 每个场景 × 视口的整页截图（仅作参考，不是视觉回归基线）
```

### 第 4 步：人工复核与补充

自动扫描会给出：标题/区域、交互元素表（role、name、testid、推荐定位、稳定性、弹窗作用域）、弹窗、alert/aria-live、触发的 API、弱定位与缺少可访问名称的清单、ariaSnapshot 摘要。**必须人工复核**：

- 打开 `page-map.md` + `screenshots/` 对照关键页面，确认核心旅程的关键控件都已出现（虚拟列表/懒加载页面打开 `scrollToBottom` 或拆分场景）；
- 核对业务状态：空 / 加载 / 错误 / 禁用 / 权限差异 / Toast / 校验错误；自动扫描只覆盖你打开到的那个状态；
- 核对数据准备与清理、登录/角色、接口依赖（`apiRequests` 仅作线索，接口契约以文档/源码为准）；
- 用 `templates/page-map.template.md` 写一份人工补充（`notes.md` 或合并到需求 README）：关键旅程、状态清单、推荐的定位策略、造数/清理、缺口与待开发补充的 testid/接口；
- 对弱定位交互元素 / 缺少可访问名称的元素，整理给开发的清单：建议补 `data-testid`、`aria-label`、`label` 或语义化标签；能改代码的地方在测试环境验证后重扫。

### 第 5 步：交付与交接

交付时给出：

- 扫描范围、环境、视口、时间；
- 产物路径（`page-map.md`、`page-map.json`、`screenshots/`、`notes.md`）；
- 概览：扫描场景数、交互元素数、testid 覆盖数、弱定位 / 缺少可访问名称数量、关键弹窗与 API；
- **定位策略建议**：语义定位优先（role/label）还是引入 `data-testid` 契约（参考缺口清单与项目规范）；
- 缺口与建议（需开发补的 testid / aria-label / 接口未知项）；
- 交接说明：本报告供 E2E 测试编写/评审使用；写测试代码时按 `page-map.md` 的推荐定位选稳定契约，不把弱定位或长 CSS 直接写进测试。

## 常见问题与处理

- **页面打不开 / 跳到登录页**：确认应用已启动、URL/baseUrl 正确；需要登录时用测试账号的 `storageState`（不要用生产账号）；扫描计划里先加登录页场景单独看登录表单结构。
- **元素很多、达到 maxElements 截断**：报告里有 `truncated` 提示；提高 `maxElements`（如 300）或按区域/场景拆分页面，不要一次性扫全站。
- **列表/内容懒加载或虚拟滚动**：给场景加 `"scrollToBottom": true`，或拆成多个点击/滚动后的状态场景；虚拟列表只渲染可视区，必要时分页/滚动分段扫描。
- **扫描不到 XHR/fetch**：页面可能走缓存/SSR/预取；先刷新并等待网络空闲，或在场景里加 `wait`；也可结合 Network 面板与接口文档核对。
- **弹窗/提示未出现**：检查 `actions` 的 target 写法与 `waitFor`；文本必须与无头浏览器渲染一致（i18n、权限、数据状态）；先扫描对应触发前页面确认按钮定位。
- **推荐定位不稳定 / 没有可访问名称**：报告会标为 `weak` 或列入缺少可访问名称清单；把该清单交给开发补 `data-testid` / `aria-label` / `label`，并把改良后页面重扫一次。
- **Chrome channel 启动失败**：脚本会自动回退 Playwright 默认 Chromium；如果两者都没有，先在项目里执行 `npx playwright install chromium` 或安装 Chrome。
- **不要做的事**：全站爬虫、把整页 DOM 保存为测试基准、把 codegen 生成的脚本直接当测试、把扫描报告当视觉回归基线、扫描生产环境或记录密码/Token/真实正文。

## 参考、模板与脚本（相对本目录）

- `scripts/scan_page.mjs`：Playwright 页面扫描器（`--config` 扫描计划 / `--url` 单页；输出 `page-map.json`、`page-map.md`、`screenshots/`）
- `templates/scan-plan.template.json`：扫描计划模板（baseUrl、视口、pages、actions、登录态 storageState 等）
- `templates/page-map.template.md`：人工复核/补充记录模板（关键旅程、状态、定位策略、造数/清理、缺口）
- `references/workflow.md`：完整流程、scan plan 写法、结果复核、交付模板与安全规范
- `references/scan-output.md`：`page-map.json` 字段、推荐定位规则（稳定性分级）、报告解读与定位策略建议
