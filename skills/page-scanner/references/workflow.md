# 页面扫描流程、scan plan 写法与交付模板

## 0. 什么时候用 / 不用

| 场景 | 是否使用 page-scanner |
| --- | --- |
| 写 / 更新 E2E 测试前，页面已实现且可访问 | ✅ 对新增/改动的关键页面与旅程扫描 |
| 排查“元素找不到 / 选择器不稳定 / 弹窗不在预期作用域” | ✅ 扫描对应页面与交互状态 |
| 想梳理某页面的可访问性名称、testid 覆盖与弱定位清单 | ✅ 用报告里的「需关注」清单推动改进 |
| 只写 API 测试 / 单元测试 | ❌ 不需要页面扫描 |
| 页面尚未实现（test-first） | ❌ 无法扫描；先约定可访问性 / testid 契约，实现后再扫 |
| 想一次性爬取整个站点 / 把整页 DOM 存下来 | ❌ 不做全站爬取与整页 DOM 快照；只扫关键旅程 |

## 1. 扫描前准备

1. **环境**：本地或测试环境 URL；确认不是生产环境。
2. **应用状态**：应用已启动、可访问；基础测试数据已准备（能打开核心页面/弹窗）。
3. **依赖**：目标项目已安装 `@playwright/test` 或 `playwright`；扫描器从**当前工作目录**解析依赖，请在项目根目录运行。
4. **登录态**：需要登录的页面，准备 Playwright `storageState` 文件（测试账号，不含生产凭据）；可在 plan 中用 `storageState` 或 CLI `--storage-state` 指定。
5. **范围**：列出要扫描的页面/场景与视口；只扫本次新增/改动相关区域，已有的 helpers/Page Object/旧 E2E 直接复用。
6. **输出目录**：建议 `page-scans/<需求标题或页面集合>/`。

## 2. 写 scan-plan.json

最小示例：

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

### 页面字段

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `name` | 建议 | 场景名（报告与截图文件用） |
| `path` / `url` | 是（二选一） | 相对 `baseUrl` 的路径，或完整 URL |
| `waitFor` | 否 | 页面加载后先等某元素可见（写法同 target） |
| `actions` | 否 | 加载后执行的动作序列（见下表）；默认不点击任何东西 |
| `scrollToBottom` | 否 | `true` 时先滚动到底再采样（懒加载/长列表） |
| `notes` | 否 | 场景说明（业务状态/前置条件） |

### 动作 DSL

| 动作 | 写法 | 说明 |
| --- | --- | --- |
| 点击 | `{ "click": <target> }` | 只做打开弹窗/面板/切换视图等无破坏动作 |
| 填写 | `{ "fill": <target>, "value": "文本" }` | 测试值（不要填真实用户数据） |
| 选择 | `{ "select": <target>, "value": "value" }` | 下拉选项 value |
| 勾选/取消 | `{ "check": <target> }` / `{ "uncheck": <target> }` | checkbox / radio |
| 按键 | `{ "press": "Escape" }` 或 `{ "press": { "target": <target>, "key": "Enter" } }` | 关闭弹窗/提交测试表单 |
| 等待可见 | `{ "waitFor": <target> }` | 等待元素出现 |
| 等待 | `{ "wait": 500 }` | ≤5000ms，仅动画/轮询必要时 |
| 跳转 | `{ "goto": "/path" }` | 场景中途跳转 |

### target 写法

```json
{ "testid": "task-form-submit" }
{ "role": "button", "name": "新建任务", "exact": true }
{ "role": "heading", "level": 1 }
{ "label": "任务标题" }
{ "placeholder": "搜索任务标题或备注…" }
{ "text": "保存", "exact": true }
{ "selector": "[data-qa=\"save\"]" }
{ "role": "button", "name": "删除", "within": { "role": "dialog", "name": "删除任务" } }
```

- 优先 `testid` / `role + name` / `label`；`selector` 仅作临时兜底；
- 需要限定在弹窗/行内时用 `within`；
- 不要执行删除/支付/提交真实订单等破坏性动作；只打开要扫描的 UI 状态。

### 顶层可选配置

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `channel` | `chrome` | 浏览器 channel；启动失败自动回退默认 Chromium |
| `locale` | `zh-CN` | 浏览器 locale |
| `storageState` | 无 | 登录态 state 文件（相对 plan 文件或绝对路径） |
| `testIdAttributes` | `["data-testid","data-test","data-qa","data-cy"]` | 扫描时识别的测试 ID 属性 |
| `maxElements` | `150` | 每个场景最多记录元素数；超出会在报告中提示截断 |
| `timeout` | `15000` | 导航/等待默认超时（ms） |
| `screenshots` | `true` | 是否保存整页截图 |
| `outputDir` | `page-scan-output` | 输出目录（可被 `--out-dir` 覆盖） |

## 3. 运行

```bash
# 在目标项目根目录（已安装 Playwright 且应用已启动）
node <skill_dir>/scripts/scan_page.mjs \
  --config page-scans/<范围>/scan-plan.json \
  --out-dir page-scans/<范围>

# 单页快速扫描
node <skill_dir>/scripts/scan_page.mjs \
  --url http://127.0.0.1:3000/ \
  --out-dir page-scans/quick-home \
  --viewport 1440x900

# 带登录态
node <skill_dir>/scripts/scan_page.mjs \
  --config page-scans/<范围>/scan-plan.json \
  --out-dir page-scans/<范围> \
  --storage-state test-results/auth/admin.json

# 有头观察（调试扫描计划时）
node <skill_dir>/scripts/scan_page.mjs --config ... --out-dir ... --headed
```

输出：

```text
page-scans/<范围>/
├── scan-plan.json
├── page-map.json
├── page-map.md
└── screenshots/<scene>-<viewport>.png
```

## 4. 结果复核清单

自动报告不是终点，必须人工复核：

- [ ] 核心旅程的关键页面/弹窗/状态都在扫描场景里（空 / 加载 / 错误 / 禁用 / 校验 / Toast / 权限等按需求补充场景）；
- [ ] 打开截图对照页面，确认关键控件都出现在元素表里；虚拟列表/懒加载是否 `scrollToBottom` 或拆分场景；
- [ ] 检查推荐定位：关键交互是否都有 `testid` / `role+name` / `label` 等稳定契约；弱定位元素和缺少可访问名称的元素是否可接受，不能接受的整理为待开发补充清单；
- [ ] 核对触发的 API（`method/path/status`）与接口文档/源码：用于造数、清理、断言；不把请求体/响应体里的敏感数据写入报告；
- [ ] 核对业务状态与数据准备：如何登录、如何造数、如何清理（现有 helpers / reset 接口 / 测试库隔离）；
- [ ] 核对是否有新需求需要的 `data-testid` 或 `aria-label` 缺失，向开发提出并在补充后重扫受影响页面；
- [ ] 把人工补充写入 `page-scans/<范围>/notes.md`（可用 `templates/page-map.template.md`）。

## 5. 交付模板

```markdown
已完成页面结构扫描（page-scanner）。

## 扫描范围
- 环境：<local/test URL>（非生产）；视口：desktop 1440×900 / mobile 390×844
- 场景：N 个（列出场景名）
- 登录态：无 / 测试账号 storageState（不暴露凭据）

## 产物
- 报告：`page-scans/<范围>/page-map.md`
- 数据：`page-scans/<范围>/page-map.json`
- 截图：`page-scans/<范围>/screenshots/`
- 计划与人工补充：`scan-plan.json`、`notes.md`

## 概览
- 场景数 / 交互元素总数 / 有 testid 数量 / 弱定位数量 / 缺少可访问名称数量 / 弹窗与 API 数量
- 关键发现（3–6 条）

## 定位策略建议
- 语义定位优先 / testid 稳定契约 / 混合；推荐做法与例外

## 待开发补充（如适用）
| 元素/页面 | 问题 | 建议补充 | 影响用例 |
| --- | --- | --- | --- |

## 下一步
- 本报告交给 E2E 测试编写流程 / test-code-generator Skill；不直接提交 codegen 或弱定位选择器。
```

## 6. 常见失败与排查

| 现象 | 处理 |
| --- | --- |
| 跳到登录页 | 准备测试账号 storageState 并传入 `--storage-state`；或先单独扫描登录页结构 |
| `[FAIL] ... waiting for locator` | 检查 target 的可访问名称/role 是否与无头渲染一致；先扫描触发前页面确认；必要时加 `waitFor`/`wait` 或检查数据状态 |
| 元素达到 `maxElements` 截断 | 提高 `maxElements` 或按区域/步骤拆分场景 |
| 列表懒加载/虚拟滚动 | `scrollToBottom: true` 或分页/分段扫描；虚拟列表只渲染可视区，需要说明局限 |
| 没有 XHR 记录 | 页面可能走缓存/SSR/预取；刷新、加 `wait` 或结合 Network/接口文档 |
| 自动回退 Chromium 仍失败 | 在项目中执行 `npx playwright install chromium` 或安装 Chrome |
| 图片/iframe 内内容看不到 | 图片无法提取文本结构；跨域 iframe 需用 `page.frames()` 单独扫描（本脚本默认只扫主 frame，可在 notes 说明） |
