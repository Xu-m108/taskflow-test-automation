# 页面元素定位策略

> 适用场景：编写 / 评审 E2E、组件测试，决定是否使用 `data-testid`，制定团队前端测试规范。
> 决策记录：[ADR-001](../03-decisions/ADR-001-locator-strategy.md)。当前测试实现：`tests/support/helpers.js`、`tests/*/e2e/*.spec.js`。

## 1. 一句话结论

- **小型、单语言、语义完善、长期稳定的项目**：语义定位优先（`getByRole` / `getByLabel`），展示型节点用稳定 ID / 类名，`data-testid` 按需补充。
- **公司级、多团队、有 QA 自动化、国际化、设计系统、E2E 规模大**：把 `data-testid` 作为**受治理的稳定契约**，用于稳定锚点、作用域与复杂组件；关键用户流程保留语义定位做可访问性守门。**推荐分层混合，而非全量 testid 或纯语义二选一。**

## 2. 定位方式优先级

| 优先级 | 方式 | 适用场景 | 本系统示例 |
| ---: | --- | --- | --- |
| 1 | `getByRole` | 原生可交互元素与语义容器：button、dialog、heading、tab、checkbox、radio、searchbox、alert、status | `page.getByRole('button', { name: '新建任务', exact: true })` |
| 2 | `getByLabel` | 表单输入、下拉框 | `dialog.getByLabel('任务标题')`、`page.getByLabel('按优先级筛选')` |
| 3 | 容器 + `filter` + 精确文本 | 动态列表行、重复结构 | `taskRow(page, '任务B')`、`projectItem(page, '工作')` |
| 4 | 稳定 ID / CSS | 无合适语义角色的展示值、状态节点、布局状态 | `#statTotal`、`#emptyTitle`、`.due-badge`、`#sidebar.open` |
| 5 | `data-testid`（`getByTestId`） | 语义定位不稳定或不适用时的显式契约 | 本小型项目暂未使用；公司项目建议见第 6 节 |

同时遵循：

- 不使用 XPath；不写从根节点开始的长 CSS 链；不用 `nth-child` 定位业务对象（仅可用于排序 / 顺序断言）。
- 不依赖 CSS Modules / styled-components 的哈希类名、组件库内部 class。
- 优先「先定位区域（行 / 弹窗），再在区域内定位控件」，避免全页面同名元素歧义。

## 3. 为什么本项目不默认用 `data-testid`

1. **已有充分语义**：原生元素 + `label for` + `aria-label` + `aria-labelledby`，`getByRole` / `getByLabel` 可直接使用。
2. **语义定位同时校验可访问性**：测试通过意味着按钮有角色、有可访问名称，移动端隐藏文字后仍保留 `aria-label`；纯 `data-testid` 测试可能在按钮失去无障碍名称后仍然通过。
3. **验证用户契约而非实现契约**：`getByRole('dialog', { name: '新建任务' })` 依赖标题与 `aria-labelledby` 的正确关联；关系断裂时失败是有效告警。
4. **成本可控**：单语言、单一前端、文案稳定、无组件库封装，文案变化导致的维护成本低。

但这不是「语义定位全面优于 testid」。它的代价是对文案变化、国际化更敏感；本项目的动态行定位仍依赖 `.task-item` / `.task-title` 等类名，统计值仍依赖 ID，这些是务实的例外。

## 4. 本系统定位方式地图

| 页面对象 | 定位方式 | 示例 / 实现位置 |
| --- | --- | --- |
| 顶栏「新建任务」按钮 | `getByRole` + `exact: true` | `page.getByRole('button', { name: '新建任务', exact: true })` |
| 空状态主按钮 | 语义角色（文案与顶栏不同，避免歧义） | `#emptyAction`（ID 点击）或 `getByRole('button', { name: '新建第一个任务' })` |
| 弹窗容器 | `getByRole('dialog', { name })` | 任务弹窗 / 项目弹窗 / 确认弹窗均不同名 |
| 表单字段 | `getByLabel` | 任务标题、备注、所属项目、优先级、截止日期、项目名称 |
| 颜色选择 | `getByRole('radio', { name: '玫红' })` | `dialog.getByRole('radio', ...)` |
| 任务行 | `.task-item` + `.task-title` 精确正则过滤 | `taskRow(page, title)` in `helpers.js` |
| 项目项 | `.project-item` + `.project-name` 精确过滤 | `projectItem(page, name)` in `helpers.js` |
| 行内完成勾选 | 行内 `getByRole('checkbox', { name })` | `标记「任务B」为已完成` / `为未完成`（名称随状态变化） |
| 行内编辑 / 删除 | 行内 `getByRole('button', { name })` | `编辑任务：任务B`、`删除任务：任务B` |
| 侧边栏项目入口 | `getByRole('button', { name: '查看项目：工作' })` | 显式 `aria-label` |
| Tab / 优先级 / 排序 | `getByRole('tab')` / `getByLabel` | `已完成`、`按优先级筛选`、`排序方式` |
| 统计数字、进度、计数 | `#id` | `#statTotal`、`#progressText`、`#resultCount`、`#navAllCount` |
| 行内徽标 / 备注 | 行内 class | `.project-badge`、`.priority-badge`、`.due-badge`、`.task-notes` |
| 空状态 / 错误横幅 / 加载态 | `#id` + 文本 | `#emptyTitle`、`#errorBanner`、`#loadingState` |
| 下拉当前选中项 | `locator('option:checked')` | 验证任务弹窗默认项目 |
| 布局状态 | class + 视口断言 | `#sidebar.open`、`toBeInViewport()` |

> 说明：绝大多数交互定位使用 `getByRole` / `getByLabel`；`#menuBtn`、`#emptyAction` 等少量交互也用了 ID，属于当前项目的务实选择，并非 100% 纯语义定位。

## 5. 定位决策树

```text
需要定位某个节点
├─ 1. 它是原生可交互元素，且可访问名称稳定吗？
│    （button / input / select / textarea / tab / checkbox / radio …）
│    ├─ 是 → getByRole / getByLabel
│    │        └─ 若同一可访问名称在当前作用域有多个 → 先用区域锚点缩小作用域
│    └─ 否 → 进入 2
├─ 2. 名称是否受 i18n、重复文案、权限 / 租户差异、组件库封装影响？
│    ├─ 是 → getByTestId（必要时先按区域 testid 限定作用域）
│    └─ 否 → 继续
├─ 3. 它是动态列表中的一行 / 卡片 / 表格行吗？
│    ├─ 是 → 稳定身份锚点：getByTestId(`task-row-${taskId}`)
│    │        或（小项目）helper：容器.filter({ has: 精确标题 })
│    └─ 否 → 继续
├─ 4. 它是无合适语义角色的展示值 / 状态 / 图表 / 空态 / 错误态吗？
│    ├─ 是 → 稳定 testid（如 stat-total、task-list-empty）或稳定 id
│    └─ 否 → 继续
└─ 5. 它只是布局 div / 样式包装吗？
     └─ 是 → 不应成为定位目标；改为定位其中的真实内容或语义控件
```

## 6. 公司项目建议：稳定契约 + 分层定位

### 6.1 为什么公司项目的天平偏向 `data-testid`

| 变量 | 小项目（本项目） | 公司级项目系统 |
| --- | --- | --- |
| 协作 | 单团队 / 单前端 | 前端、后端、QA、多业务线、外包 |
| 文案 | 单语言、稳定 | 国际化、多租户、权限差异、A/B 实验 |
| UI 实现 | 原生 HTML/CSS | 设计系统 / 组件库（AntD、Element Plus、MUI、自研） |
| 测试规模 | 30 个 E2E + 18 个 API | 数百上千条 E2E / 集成测试 |
| 生命周期 | 示例 / 短期 | 长期演进、频繁重构与改版 |
| 测试编写者 | 开发兼测试 | 专职 QA / 测试开发与研发并行 |

在这些条件下，`data-testid` 的收益会被放大：**降低文案 / 样式 / 重构导致的定位器维护成本，提供跨角色可约定的稳定契约**。

### 6.2 推荐方案（不是全量 testid）

1. **稳定锚点用 testid**：页面区域、弹窗、表单、表格行、统计值、空 / 错 / 载状态。
2. **重复文案或封装组件用 testid**：多个「确定 / 取消 / 删除」、被组件库包装后名称不可控的控件。
3. **动态数据用业务 ID**：`task-row-${taskId}`，不用行下标、时间戳或可见文案。
4. **关键用户流程保留语义定位**：主流程按钮、表单标签继续用 `getByRole` / `getByLabel`，或补充 axe / 可访问性检查，避免「testid 全绿但键盘不可用」。
5. **全部定位细节集中在 Page Object / Locator 层**：测试用例只调用语义化方法，方便统一切换策略与复用。
6. **测试 ID 视为公共 API**：命名规范、透传规范、评审与生命周期管理。

### 6.3 `data-testid` 命名规范

格式：`<domain>-<component>-<element>[-<businessKey>]`，小写 + 短横线：

```text
task-list
task-row-${taskId}
task-action-edit
task-action-delete
task-dialog
task-form-title
task-form-submit
project-nav-item-${projectId}
stat-total
confirm-dialog
confirm-dialog-confirm
```

禁止：

- 用可见文案、数组下标、随机值、时间戳作为 ID：`row-0`、`delete-按钮`；
- 同一页面重复 ID（Playwright strict mode 会直接报错）；
- 把 testid 打在只负责布局的外层 `div` 上；
- 微前端 / 多子应用无前缀导致冲突（使用 `crm-task-row-1` 这类应用前缀，或通过 `getByTestId('crm-app').getByTestId(...)` 限定作用域）。

### 6.4 组件库透传

- 自研组件库：把 `data-testid` 作为对外属性显式写入 props 并透传到真实可交互节点；
- 表格：通过 `onRow` / row props 注入 `data-testid`；
- 弹窗：确认根节点与确认按钮都可被定位，不只放在遮罩层；
- 每次升级组件库时，跑一遍定位器冒烟，避免内部结构调整影响透传。

### 6.5 Page Object 层示例（公司项目伪代码）

```ts
// pages/tasks.page.ts
export class TasksPage {
  constructor(private readonly page: Page) {}

  readonly list = () => this.page.getByTestId('task-list');
  readonly row = (id: string) => this.page.getByTestId(`task-row-${id}`);
  readonly totalStat = () => this.page.getByTestId('stat-total');

  async createTask(input: { title: string; project?: string }) {
    await this.page.getByTestId('task-action-new').click();
    const dialog = this.page.getByTestId('task-dialog');
    await dialog.getByTestId('task-form-title').fill(input.title);
    if (input.project) {
      await dialog.getByLabel('所属项目').selectOption({ label: input.project });
    }
    await dialog.getByTestId('task-form-submit').click();
  }
}
```

```ts
// tests/tasks.spec.ts
test('创建任务后列表与统计更新', async ({ page, request }) => {
  const tasks = new TasksPage(page);
  await tasks.createTask({ title: '撰写季度复盘报告', project: '工作' });

  await expect(tasks.list()).toContainText('撰写季度复盘报告');
  await expect(tasks.totalStat()).toHaveText('1');
});
```

如果团队选择「全量 testid」也可以工作，但至少要补：

- 独立的可访问性自动检查（axe-core / Playwright accessibility snapshot）；
- 代码评审时确认 testid 落在真实的 `button` / `input` 上，而不是不可交互的 `div`；
- 关键用户流程保留少量语义断言，避免测试退化为纯 DOM 点击脚本。

## 7. 本项目若升级为公司系统，建议的 testid 落点

| 区域 | 建议 testid |
| --- | --- |
| 顶栏 | `topbar`、`task-action-new`、`search-input` |
| 侧边栏 | `sidebar`、`project-nav-item-${id}`、`project-action-edit`、`project-action-delete` |
| 统计 | `stat-total`、`stat-active`、`stat-completed`、`stat-overdue`、`progress-text` |
| 列表 | `task-list`、`task-row-${id}`、`task-action-edit`、`task-action-delete`、`task-list-empty`、`task-list-error`、`task-list-loading` |
| 任务弹窗 | `task-dialog`、`task-form-title`、`task-form-notes`、`task-form-project`、`task-form-priority`、`task-form-due`、`task-form-submit` |
| 项目弹窗 | `project-dialog`、`project-form-name`、`project-form-color-${colorName}`、`project-form-submit` |
| 确认弹窗 | `confirm-dialog`、`confirm-dialog-title`、`confirm-dialog-cancel`、`confirm-dialog-confirm` |
| 反馈 | `toast`、`error-banner` |

迁移方式：新组件、新用例按新规范；旧用例在修改对应区域时顺手迁移；不为了统一测试 ID 停下业务做全量重写。

## 8. 常见反模式

| 反模式 | 问题 | 替代做法 |
| --- | --- | --- |
| 绝对 XPath `/html/body/div[2]/...` | 任何布局调整即失效 | 语义定位 / 区域锚点 |
| `nth-child` 定位业务对象 | 排序、筛选一变就点错 | 业务 ID 或精确标题过滤 |
| 依赖 CSS Modules 哈希类 | 构建即变化 | testid 或语义 |
| 用 `getByText` 定位所有东西 | 重复文案、文案变化敏感 | 角色 + 名称 / testid |
| testid 打在外层 `div` 再 `.click()` | 绕过真实交互与可访问性 | 打在真实 `button` / `input`，或区域 testid + 内部 `getByRole` |
| 同一 testid 多处复用 | strict mode 报错或误点 | 唯一 ID 或作用域前缀 |
| 随机 / 自增 testid 进断言 | 无法稳定复用 | 业务键 + 稳定命名 |
| 为通过测试而加 `force: true` | 掩盖遮挡、禁用、动画等真实问题 | 等待真实状态，修复交互本身 |

## 9. 评审清单

- [ ] 定位表达了用户意图或稳定的测试契约，而不是 DOM 层级细节；
- [ ] 没有新增 XPath / 长 CSS 链 / 哈希类名依赖；
- [ ] 动态行、重复按钮已限定作用域，不存在歧义；
- [ ] 若使用 testid：命名符合规范、落在真实控件或稳定容器、无重复、组件库已透传；
- [ ] 关键流程仍有关键语义 / 可访问性断言或专项扫描；
- [ ] 新增定位方式已封装进 helper / Page Object，不散落在用例中。
