# page-map 输出字段与定位建议规则

## 1. `page-map.json` 结构

```json
{
  "meta": {
    "scannedAt": "2026-12-18T09:00:00.000Z",
    "baseUrl": "http://127.0.0.1:3000",
    "browser": "Chromium (channel=chrome) headless",
    "viewports": [{ "name": "desktop", "width": 1440, "height": 900 }],
    "maxElements": 150,
    "scenes": 2,
    "failures": 0,
    "tool": "page-scanner"
  },
  "scans": [
    {
      "name": "home",
      "viewport": { "name": "desktop", "width": 1440, "height": 900 },
      "url": "http://127.0.0.1:3000/",
      "notes": "首页默认状态",
      "title": "TaskFlow · 待办事项管理系统",
      "headings": [{ "level": 1, "text": "所有任务" }],
      "landmarks": [{ "tag": "nav", "role": "navigation", "name": "任务视图", "testId": null, "id": null }],
      "dialogs": [{ "name": "新建任务", "testId": null, "id": "taskDialog", "tag": "dialog", "modal": true }],
      "alerts": [{ "role": "alert", "live": null, "text": "……", "testId": null }],
      "elements": [
        {
          "tag": "button",
          "role": "button",
          "name": "新建任务",
          "testId": null,
          "testIdAttr": null,
          "id": "newTaskBtn",
          "inputType": null,
          "placeholder": null,
          "label": null,
          "href": null,
          "disabled": false,
          "checked": null,
          "required": false,
          "expanded": null,
          "interactive": true,
          "inDialog": null,
          "dialogScope": null,
          "locator": {
            "recommended": "getByRole('button', { name: '新建任务', exact: true })",
            "kind": "role",
            "stability": "high",
            "alternatives": ["#newTaskBtn"]
          }
        }
      ],
      "stats": {
        "totalElements": 40,
        "interactive": 20,
        "testIdCount": 0,
        "weakLocatorCount": 3,
        "missingAccessibleNameCount": 0,
        "interactiveWithoutStrongContractCount": 1,
        "truncated": false
      },
      "weakLocators": [],
      "missingAccessibleName": [],
      "textSummary": "……页面可见文本摘要（1500 字以内）",
      "apiRequests": [{ "method": "GET", "path": "/api/tasks?sort=created_desc", "status": 200, "resourceType": "fetch" }],
      "consoleErrors": [],
      "ariaSnapshot": "……ariaSnapshot 文本（最多 6000 字）",
      "screenshot": "screenshots/home-desktop.png",
      "error": null
    }
  ]
}
```

### 字段说明

| 字段 | 说明 |
| --- | --- |
| `name` / `viewport` / `url` / `notes` | 场景名、视口、最终 URL、备注 |
| `title` | `document.title` |
| `headings` | 可见标题（level + text，最多 40 个） |
| `landmarks` | 可见 header/nav/main/aside/footer/section/form 及 landmark role（最多 60 个） |
| `dialogs` | 可见弹窗（`dialog`、`[role=dialog]`、`[role=alertdialog]`、`[aria-modal=true]`）的名称/testid/id/modal |
| `alerts` | 可见 `[role=alert|status]`、`[aria-live]` 区域（最多 30 个） |
| `elements` | 可见交互元素、带 testid 的元素、明显语义容器（最多 `maxElements`；达到上限 `stats.truncated=true`） |
| `elements[].locator` | 推荐定位、类型（`testid` / `role` / `label` / `placeholder` / `id` / `text` / `none`）、稳定性（`high` / `medium` / `weak`）、备选 |
| `elements[].inDialog` / `dialogScope` | 元素所在弹窗的名称/testid/tag/selector（用于限定作用域，避免与页面同名控件混淆） |
| `stats` | 元素/交互/ testid/弱定位/缺少可访问名称/无稳定契约数量，是否截断 |
| `weakLocators` | 弱定位元素摘要（最多 40 条） |
| `missingAccessibleName` | 可见交互元素但缺少可访问名称的清单（最多 40 条） |
| `textSummary` | 页面可见文本摘要（前 1500 字） |
| `apiRequests` | 捕获的 `xhr/fetch/document` 请求：`method`、`path`（含 query）、`status`、`resourceType`（最多 40 条；**不记录请求/响应体**） |
| `consoleErrors` | 控制台错误 / pageerror（最多 20 条） |
| `ariaSnapshot` | `body` 的 ariaSnapshot YAML 摘要（截断 6000 字，部分页面可能为空） |
| `screenshot` | 相对输出目录的截图路径（`--no-screenshots` 时为 null） |
| `error` | 场景失败时的错误摘要（其他字段为空/默认）；全部场景失败时进程退出码 1 |

> `page-map.json` 是扫描结果，不是测试代码；`ariaSnapshot`/`textSummary` 可能包含页面可见文本，提交前检查是否含敏感数据。

## 2. 推荐定位规则（脚本内置）

按优先级从高到低为每个可见元素选择推荐定位：

| 优先级 | 条件 | 推荐写法 | `kind` | `stability` |
| ---: | --- | --- | --- | --- |
| 1 | 存在 `data-testid` / `data-test` / `data-qa` / `data-cy` | `getByTestId('x')`（非 `data-testid` 属性用 `locator('[data-qa="x"]')`） | `testid` | `high` |
| 2 | 表单控件有关联 `<label>` / `aria-label` | `getByLabel('字段')` | `label` | `high` |
| 3 | 可交互角色（button/link/checkbox/radio/tab/menuitem/option/switch/textbox/searchbox/combobox/slider/spinbutton）或 heading，且有稳定可访问名称（非 placeholder） | `getByRole('button', { name: '新建任务', exact: true })` | `role` | `high` |
| 4 | 只有 placeholder 的输入框/文本域 | `getByPlaceholder('…')` | `placeholder` | `medium`（placeholder 文案可能变，建议补 label/testid） |
| 5 | 有稳定 `id` | `#id` | `id` | `medium` |
| 6 | 仅有文本 | `getByText('…', { exact: true })` | `text` | `weak` |
| 7 | 无可用名称/testid/id | `null`（列入弱定位/缺失清单） | `none` | `weak` |

- 备选定位在 `locator.alternatives`（如 `getByRole` + `#id`、`getByPlaceholder` + `#id`）；`getByTestId` 时也会给出对应的 `role+name` / `label` 备选，便于评审语义定位；
- **元素在弹窗内时**：`inDialog`/`dialogScope` 给出作用域信息；在测试中应先定位弹窗作用域（`page.getByRole('dialog', { name })` 或 dialog testid），再在内部定位目标元素，避免同名的顶层/弹窗内按钮冲突；
- 推荐规则只做启发式判断（可访问名称近似计算：aria-label → aria-labelledby → label → placeholder/title → 文本），**关键元素必须人工复核**；无头渲染与真实页面可能因权限/数据/语言有差异，遇到歧义以人工核对为准；
- 不推荐生成或使用：XPath、长 CSS 链、`nth-child` 业务对象、组件库哈希 class、纯坐标点击。

## 3. 稳定性分级怎么用

| 等级 | 含义 | 测试建议 |
| --- | --- | --- |
| `high` | testid / label / 稳定 role+name | 可直接作为 E2E 定位；语义定位优先项目可保留 role+name 做可访问性断言 |
| `medium` | 依赖 placeholder 或 id | 可用但需关注文案/ID 变更；建议补 label/testid；ID 在重构中可能变化 |
| `weak` | 只有文本 / 无可用契约 | 不直接写进测试；列出待开发补充 `data-testid` / `aria-label` / `label`，或人工确认可用语义 |

## 4. `page-map.md` 阅读顺序

1. **概览表**：每个场景的交互元素、testid、弱定位、缺少可访问名称、弹窗数量与状态；失败场景标红；
2. **场景详情**：
   - 标题与区域：页面 H1-H6 与 landmark（理解页面骨架）；
   - 关键元素与定位建议：role / 可访问名称 / testid / 推荐定位 / 稳定性 / 说明（弹窗作用域、disabled、required、checked、placeholder、id、href）；
   - 弹窗与动态提示：可见 dialog、alert/status/aria-live；
   - 触发的 API：method/path/status（用于造数、清理、断言线索）；
   - 控制台错误（如有）；
   - **需关注**：缺少可访问名称的交互元素 + 弱定位元素清单（推动开发补充 testid/aria-label/label）；
   - 可折叠的 ariaSnapshot 摘要。
3. **人工补充 `notes.md`**：自动报告只覆盖你打开到的状态；关键旅程、空/错/加载/禁用/权限状态、数据准备/清理、待确认项需人工补全（模板：`templates/page-map.template.md`）。

## 5. 定位策略建议（按项目类型）

| 项目类型 | 建议 |
| --- | --- |
| 小型 / 单语言 / 语义完善内部系统 | 语义定位优先（role / label），testid 仅用于无合适语义的展示值或复杂组件；弱定位元素优先补 `aria-label`/`label` |
| 公司级 / 多团队 / QA 自动化 / 国际化 / 设计系统 / 组件库 | `data-testid` 作为稳定契约（由开发透传），关键旅程保留语义断言 + axe 可访问性检查；页面地图的 testid 缺口清单用于推动开发补齐 |
| 组件库封装深 / 重复文案多 | 区域 testid + 内部 testid 或 role-within-scope；避免依赖组件库内部 class / DOM 层级 |
| 原生 App / 小程序 | 本扫描器面向 Web；同类方法换用对应平台的页面树/检查器工具 |

## 6. 安全与隐私

- 扫描只针对本地/测试环境；默认 headless；不在共享屏幕环境输出凭据。
- 不把请求/响应体、Cookie、Token、密码写入 plan 或报告；登录态用 `storageState` 文件，文件本身不提交仓库。
- `page-map.json` 的 `textSummary` / `ariaSnapshot` 可能含页面可见文本；提交到仓库前确认不含敏感数据。
- 扫描只执行 plan 中显式声明的动作；默认只打开页面不点击，避免对业务数据产生副作用。
