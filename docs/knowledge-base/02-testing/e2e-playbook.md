# E2E 测试手册（Playwright）

> 适用场景：给系统新增 / 修改 E2E 用例、排查失败、评审测试代码、接入 CI。
> 事实源：`playwright.config.js`、`tests/<需求标题>/e2e/`、`tests/support/helpers.js`、`package.json`。

## 1. 测试策略：E2E 不是越多越好

当前测试分两层：

| 层级 | 工具 | 当前数量 | 负责验证 | 特点 |
| --- | --- | ---: | --- | --- |
| API 测试 | `node:test` + `fetch` | 18 | 字段校验、状态码、业务规则、SQL 行为、协议边界 | 快、稳定、定位失败精确 |
| E2E 测试 | Playwright + Chrome | 30 | 真实浏览器中的关键用户旅程、界面状态、前后端联调、响应式 | 慢、贴近用户、维护成本高 |

原则：

- **业务规则和边界优先沉到 API 测试**；E2E 只保留「用户真正会走、且跨前后端才能验证」的流程。
- 目前前端逻辑较轻，没有单独的前端单元 / 组件测试；如果前端拆分为组件或复杂度上升，应补组件测试，而不是继续把所有细节塞进 E2E。
- E2E 当前串行约 47 秒；当用例增长导致反馈时间超过团队可接受范围时，再考虑并行化与分片（见第 9 节）。

## 2. 运行配置（`playwright.config.js`）

| 配置 | 值 | 原因 |
| --- | --- | --- |
| `testDir` / `testMatch` | `./tests` / `**/*.spec.js` | 只收集各需求 `e2e/` 下的 spec，与 API 的 `*.test.js` 分离 |
| `fullyParallel` / `workers` | `false` / `1` | 共享同一服务与内存库，串行保证确定性；用例间通过 `resetData` 隔离 |
| `timeout` / `expect.timeout` | 30s / 6s | 给慢机器留余量；断言默认 6 秒自动重试 |
| `retries` | 本地 0；`CI` 时 1 | 本地必须暴露不稳定；CI 仅缓解基础设施抖动，需统计 flaky 率 |
| `use.channel` | `'chrome'` | 复用本机已安装的 Google Chrome，无需下载浏览器 |
| `use.locale` | `'zh-CN'` | 固定区域设置 |
| `trace` | `retain-on-failure` | 失败时保留完整操作轨迹，供 `show-trace` 回放 |
| `screenshot` | `only-on-failure` | 失败时自动截图 |
| `use.video` | `E2E_VIDEO` 环境变量，默认 `off` | 默认不录屏以节省时间与磁盘；`on` 保留全部视频，`retain-on-failure` 只在失败时保留，`on-first-retry` 只在首次重试时录制。视频输出在 `test-results/<case>/video.webm` |
| `reporter` | `list` + `html` | 终端可读 + `playwright-report/` 可交互报告 |
| `webServer.command` | `node --disable-warning=ExperimentalWarning server/index.js` | 启动真实服务 |
| `webServer.url` | `http://127.0.0.1:<PORT>/api/health` | 用健康检查判断就绪；默认端口 4173，可用 `E2E_PORT` 覆盖 |
| `webServer.env` | `PORT`, `DB_PATH=:memory:`, `NODE_ENV=test` | 每次运行全新内存库，不污染 `data/todo.db` |
| `webServer.reuseExistingServer` | `false` | 绝不复用旧进程，避免连接旧代码 / 旧数据 |

## 3. 测试隔离模型

```text
playwright test 启动
  └─ webServer 启动真实服务：PORT=4173, DB_PATH=:memory:
       └─ 首次启动写入默认项目：工作(1) / 个人(2) / 学习(3)
  └─ worker 1 依次执行用例
       ├─ beforeEach: resetData(request)  ← 通过真实 API 清理
       │    ├─ GET /api/tasks → 逐条 DELETE
       │    ├─ GET /api/projects → 删除 id>3 的自定义项目（force=true）
       │    └─ PATCH 项目 1/2/3 恢复默认名称与颜色
       ├─ beforeEach: openApp(page) → goto('/') + 等 loading 隐藏 + 等 h1 可见
       ├─ 用例体：Arrange（API 造数）→ Act（UI 操作）→ Assert（UI + API）
       └─ 用例结束：Playwright 关闭 page 上下文；数据由下一个用例的 resetData 清理
```

关键约定：

- **不要把 `resetData` 当成业务的一部分**：它是测试夹具，只通过公开 API 操作数据。
- 用例尽量不删除默认项目 1/2/3：`resetData` 只能恢复它们的名称与颜色，不能重建被删掉的默认项目。若确实要测默认项目删除，需先扩展 `resetData` 的恢复逻辑。
- 不依赖上一个用例的残留数据；每个用例都能单独运行、单独通过。
- 新用例通过 API 或 UI 自己造数据，不读取共享外部文件或全局状态。

## 4. 目录、命名与代码结构

```text
tests/
├── TaskFlow 基础功能/e2e/             # v1 基线（18 个用例）
│   ├── tasks.spec.js                  # 任务核心流程（7）
│   ├── filters.spec.js                # 筛选、搜索与排序（3）
│   ├── projects.spec.js               # 项目管理与项目视图（5）
│   └── ui.spec.js                     # 健壮性、接口失败、移动端（3）
├── TaskFlow 新功能需求文档/e2e/       # v2 新功能（12 个用例）
│   ├── planning.spec.js               # 日期视图、子任务、重复任务（3）
│   ├── efficiency.spec.js             # 快速添加、自定义视图、批量操作（4）
│   └── advanced.spec.js               # 提醒、日历、模板、备份、移动端（5）
└── support/
    └── helpers.js                     # 所有跨用例复用的工具；不包含断言型业务用例
```

- 新增需求按**需求标题**在 `tests/<需求标题>/e2e/` 下放置 spec 和 `cases.json`，无需修改 Playwright 配置即可被自动发现；spec 通过 `../../support/helpers.js` 引入共享 helpers。
- 文件名按**业务域**划分，不按页面或技术分层划分。
- `test.describe` 用中文业务域描述；`test` 名称写「场景：关键结果」，让人不看代码也知道验证了什么。
- 公共定位器 / 造数 / 页面打开逻辑放 `tests/support/helpers.js`；其余保持用例内可读，不要过度抽象。
- 一个用例只验证一条主业务链路及其直接分支；超长用例优先按「取消 / 确认 / 校验」拆分为独立场景，或保留为完整旅程但保证步骤线性可读。

## 5. 编写模式

### 5.1 Arrange–Act–Assert 与「API 造数、UI 操作、双端断言」

| 阶段 | 推荐做法 | 原因 |
| --- | --- | --- |
| Arrange | 用 `request` 调 API 造任务 / 项目；少量核心创建流程才从 UI 操作 | 造数快、失败点清晰、不受 UI 变化影响 |
| Act | 尽量通过用户可见 UI 操作（点击、填写、勾选、选择） | 验证真实交互与前后端联调 |
| Assert UI | 断言用户可见结果、统计、徽标、空状态、弹窗关闭、无障碍属性 | 验证行为，而不是实现细节 |
| Assert API | 关键写入后用 API 核对落库字段、刷新后仍存在 | 防止「界面看起来对了但数据没写对」 |

### 5.2 标准模板

```js
import { test, expect } from '@playwright/test';
import {
  resetData,
  openApp,
  reloadApp,
  createTask,
  getProjectId,
  taskRow,
} from '../../support/helpers.js';

test.describe('某业务域', () => {
  test.beforeEach(async ({ request, page }) => {
    await resetData(request);
    await openApp(page);
  });

  test('场景：一句话说明预期结果', async ({ page, request }) => {
    // Arrange：用 API 快速准备数据
    const workId = await getProjectId(request, '工作');
    await createTask(request, { title: '已有任务', projectId: workId });
    await reloadApp(page);

    // Act：通过用户可见 UI 操作
    await taskRow(page, '已有任务')
      .getByRole('checkbox', { name: '标记「已有任务」为已完成' })
      .check();

    // Assert：用户可见结果 + 统计 + API 核对
    await expect(taskRow(page, '已有任务')).toHaveClass(/done/);
    await expect(page.locator('#statCompleted')).toHaveText('1');
    const res = await page.request.get('/api/tasks');
    expect((await res.json()).tasks[0].completed).toBe(true);
  });
});
```

### 5.3 等待与稳定性

- 只用 **Playwright 自动等待 + Web-first 断言**：`await expect(locator).toHaveText(...)`、`toBeVisible()`、`toHaveCount()` 等。
- **不写 `waitForTimeout` / 固定 sleep**。如果不得不等待某个状态，等待可观察信号（元素可见、文案出现、loading 隐藏、网络响应完成），而不是等时间。
- 调用 `page.reload()` 后，用 `reloadApp(page)` 等 `#loadingState` 隐藏，再继续断言。
- 涉及日期一律用 `dateOffset(n)` 生成相对本地日期，不写死 `2026-12-17`，否则过几天用例就会失效。
- 截图 / 视频排障注意 CSS 入场动画：页面加载或弹窗刚打开时立即截图，可能拍到 `item-in` / `modal-in` 动画中间帧（半透明、位移）。等动画结束或使用 `animations: 'disabled'` 截图。
- 当页面操作会触发异步刷新（如勾选后重新拉列表）时，先等可变的状态（checkbox 名称变化、行 class、统计数字）再继续，不要依赖 `sleep`。

### 5.4 数据与命名约定

- 用例内任务标题要唯一且可读，例如 `任务A`、`撰写季度复盘报告`；避免依赖列表顺序，除非用例明确验证排序。
- 动态行用 `taskRow(page, title)` / `projectItem(page, name)` 精确定位，内部用完整匹配正则 + `.filter()`。
- 失败截图和 trace 在 `test-results/`；不要提交到仓库（已在 `.gitignore`）。

### 5.5 冒烟 / 回归标签

- 每个 E2E 用例至少带 `@regression`；关键主路径同时带 `@smoke`。
- 写法：`test('...', { tag: ['@smoke', '@regression'] }, ...)`；非主路径 `{ tag: '@regression' }`。
- 冒烟子集保持 8 条左右、稳定、约 10–15 秒；边界 / 错误 / 移动端用例放回归，不放进冒烟。
- 运行：`npm run test:e2e:smoke`、`npm run test:e2e:regression`；全量仍用 `npm run test:e2e`。

## 6. 命令速查

```bash
cd todo-system

# 全部 E2E（30 个）
npm run test:e2e

# 先列出用例，确认名称 / 文件行号 / 数量
npx playwright test --list

# 按需求运行（关键字可模糊匹配，前提是唯一命中；底层等价于传 tests/<需求标题>/e2e）
npm run test:e2e:req -- "新功能"
npm run test:e2e:req -- "TaskFlow 基础功能"
# 也可以直接传需求 e2e 目录（含空格路径必须加引号）
npx playwright test "tests/TaskFlow 新功能需求文档/e2e"

# 运行单条用例：按用例名匹配（-g 支持正则）
npm run test:e2e:case -- "提醒中心"
npx playwright test -g "提醒中心"
# 运行单条用例：按「文件:行号」精确定位（最稳妥，不受重名影响）
npm run test:e2e:case -- "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25"
npx playwright test "tests/TaskFlow 新功能需求文档/e2e/advanced.spec.js:25"

# 只跑某个 spec 文件
npx playwright test "tests/TaskFlow 新功能需求文档/e2e/planning.spec.js"

# 单条用例 + 调试（npm 脚本会把额外参数透传给 Playwright）
npm run test:e2e:case -- "提醒中心" --debug
npm run test:e2e:case -- "提醒中心" --headed

# UI 模式（时间旅行调试）
npm run test:e2e:ui

# 有头模式 / 调试模式（会打开真实 Chrome）
npx playwright test --headed
npx playwright test --debug

# 有头 + 慢速演示：每个操作放慢 250ms，适合向他人演示或自己观察
E2E_SLOW_MO=250 npx playwright test --headed --workers=1

# 单条用例慢速观察
E2E_SLOW_MO=250 npm run test:e2e:case -- "提醒中心" --headed

# 慢速演示 + 录屏：保留每个用例的 webm 视频，输出在 test-results/<case>/video.webm
E2E_VIDEO=on E2E_SLOW_MO=250 npx playwright test --headed --workers=1

# 只录失败用例的视频（测试通过则自动删除视频，节省空间）
E2E_VIDEO=retain-on-failure npm run test:e2e

# 重复运行，暴露不稳定用例
npx playwright test --repeat-each=2

# 更换端口（4173 被占用时）
E2E_PORT=4180 npm run test:e2e

# 查看 HTML 报告
npm run test:e2e:report

# 回放失败 trace
npx playwright show-trace test-results/<case>/trace.zip
```

> 说明：`test:e2e:req` / `test:e2e:case` 由 `scripts/e2e-run.mjs` 实现。`req` 支持需求目录名或唯一子串匹配；`case` 的参数包含 `.spec.js` 时按文件过滤，否则按 `-g` 匹配用例名。两者都会把 `--` 之后的额外参数原样传给 Playwright（如 `--headed`、`--debug`、`--list`）。

## 7. 失败排查路径

先看错误类型，不要盲目重跑：

| 现象 | 优先检查 | 常见根因 / 处理 |
| --- | --- | --- |
| `webServer` 启动失败 / 端口占用 | `lsof -iTCP:4173 -sTCP:LISTEN`；换 `E2E_PORT` 或结束占用进程 | 上次异常退出残留进程；`reuseExistingServer: false` 不会自动复用 |
| 浏览器启动失败 / 找不到 Chrome | 本机是否安装 Google Chrome；或按 README 改用 Playwright 自带 Chromium | 机器没有 Chrome；CI 镜像未安装浏览器 |
| 定位到多个元素（strict mode violation） | 读报错里的候选元素；检查按钮 / 弹窗是否同名；用作用域或更精确名称 | 例：页面同时有多个「新建任务」按钮；本项目通过不同可访问名称区分（如空状态按钮叫「新建第一个任务」） |
| 元素一直不可见 / 不可操作 | 截图 + trace；检查是否被弹窗、遮罩挡住；是否在移动端抽屉里未打开 | 未等待遮罩关闭、弹窗仍打开、桌面 / 移动端断点判断错误 |
| 断言文案 / 数量不对 | 对比预期、UI 实际值、API 返回值 | 业务规则预期写错、排序规则理解错、前端状态刷新竞态 |
| 刷新后数据丢失 | 检查请求是否失败、是否用了 `:memory:`、是否在另一个进程 | E2E 用内存库，刷新页面数据仍在；重跑测试则是全新库 |
| 偶发失败，重跑通过 | `--repeat-each` 复现；看 trace 中等待和网络时序 | 数据依赖、未等待状态、动画、时间边界；不要用 `waitForTimeout` 掩盖 |
| 测试没报错但界面错了 | 补断言或做人工 / 截图巡检 | 例：CSS 优先级导致桌面端出现移动端菜单按钮，行为测试未覆盖可见性 |

## 8. Flaky 测试治理

**定义**：同一提交下，无代码变化而重跑通过，或 `--repeat-each` 出现失败，即视为不稳定，必须记录与修复。

处理流程：

1. 用 `--repeat-each=3` 或循环运行复现，保留失败 trace；
2. 归因：数据依赖 / 时序 / 动画 / 日期时区 / 并发共享状态 / 环境；
3. 修复根因，而不是加长 `timeout` 或 `waitForTimeout`；
4. 修复前若必须合入其他改动，临时隔离该用例并限期处理；
5. 记录到团队质量看板，关注 flaky 率与定位器相关维护时间。

## 9. 规模扩展路线

当用例数量或运行时间增长后：

- **按 worker 隔离**：每个 worker 独立端口 + 独立 SQLite 文件（或独立 schema），变成并行执行；
- **冒烟 / 回归分层**：给关键用例打标签（如 `@smoke`），PR 跑冒烟、合并后跑全量；
- **按业务域分片**：CI 中按文件 / 标签分片；报告合并；
- **E2E 只保留高价值路径**：把字段校验、穷举筛选、权限矩阵等下沉到 API / 集成测试；
- **增加可访问性自动化**：`@axe-core/playwright` 扫描 + 关键语义断言；
- **视觉回归**：对关键页面与主题做截图对比（需先关闭动画、稳定数据）；
- **观测**：记录用例耗时、失败率、重试通过率、定位器相关改动次数。

## 10. 新用例 DoD 与评审清单

- [ ] 对应的测试点已存在（`TP-xx`，见 [测试点总览](../../../test-points/README.md)），并已更新其覆盖状态；
- [ ] 用例名称描述「场景 + 预期结果」，失败时一眼知道坏了什么；
- [ ] Arrange 用 API，Act 用 UI，Assert 覆盖 UI 状态和必要的数据落库；
- [ ] 不依赖其他用例的数据与顺序；能单独运行通过；
- [ ] 使用语义化定位或已有 helper，不新增 XPath / 长 CSS 链 / `nth-child` 找业务行；
- [ ] 无固定 `waitForTimeout` / sleep；无硬编码日期；
- [ ] 覆盖了取消、校验、空状态等直接分支（如适用）；
- [ ] 本地 `npm test` 全绿，`--repeat-each=2` 通过；
- [ ] 更新了 [用例目录](test-case-catalog.md) 的条目与追踪矩阵。

## 11. CI 接入建议

最小流水线步骤：

```yaml
# 伪代码，按实际 CI 平台调整
- run: npm ci
- run: npm run test:api
- run: npm run test:e2e
- uses: actions/upload-artifact@v4   # 失败时上传 playwright-report / test-results
  if: always()
```

注意：

- 当前配置使用系统 Chrome；CI 镜像需预装 Google Chrome，或按 README 改为 Playwright 自带 Chromium（删掉 `channel: 'chrome'` 并执行 `npx playwright install --with-deps chromium`）。
- 失败时上传 `playwright-report/` 与 `test-results/`（trace、截图），否则排障成本很高。
- 只有在 CI 中才启用 `retries: 1`，并监控重试通过率；不要把重试当作稳定性方案。

## 12. 关联阅读

- [页面元素定位策略](locator-strategy.md)
- [测试用例目录与追踪矩阵](test-case-catalog.md)
- [ADR-002：E2E 测试架构](../03-decisions/ADR-002-e2e-test-architecture.md)
- [实践复盘与经验](../05-retro/lessons-learned.md)
