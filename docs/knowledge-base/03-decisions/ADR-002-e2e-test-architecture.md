# ADR-002：E2E 测试架构（真实服务 + 内存库 + 串行 + API 重置）

| 项目 | 内容 |
| --- | --- |
| 状态 | 已采纳（Accepted） |
| 日期 | 2026-12-17 |
| 范围 | `playwright.config.js`、`tests/<需求标题>/e2e/`、`server/` |
| 关联 | [E2E 手册](../02-testing/e2e-playbook.md)、[用例目录](../02-testing/test-case-catalog.md)、[ADR-001](ADR-001-locator-strategy.md) |
| 复审触发 | E2E 用例 > 60 或单次运行 > 5 分钟；需要多浏览器 / 并行执行；引入登录与多用户数据 |

## 1. 背景

系统是「浏览器 SPA + Express API + SQLite」的单进程应用。E2E 需要：

- 验证真实浏览器与真实后端的联调，而不是大量 mock；
- 每次运行数据干净、用例互不影响，不污染开发数据库 `data/todo.db`；
- 失败可回放、可定位；
- 在单机 / 小团队条件下保持简单、快速。

## 2. 备选方案

| 维度 | 方案 A（采纳） | 备选 | 取舍原因 |
| --- | --- | --- | --- |
| 被测对象 | 真实 Express + 真实 SQLite（`:memory:`）+ 真实 Chrome | 拦截 / mock 全部 API | mock 无法验证接口、校验、SQL 与持久化；仅在 E2E-16/17 用 `page.route` 模拟失败路径 |
| 测试数据 | 每个 Playwright 进程全新内存库 | 文件库 + 每用例清空 | 内存库自然隔离、无需清理文件；缺点是进程结束即丢失，这正符合测试需求 |
| 隔离方式 | 单 worker 串行 + `beforeEach` 调真实 API `resetData()` | 每用例重启服务 | 重启服务太慢；串行 + API 重置在 18 个用例规模下约 19 秒，简单可靠 |
| 造数方式 | Arrange 用 `request` 调 API；Act 用 UI | 全部从 UI 造数 | API 造数快、失败定位清晰；核心创建流程仍保留 UI 操作（E2E-02 等） |
| 浏览器 | 本机 Google Chrome（`channel: 'chrome'`） | Playwright 自带 Chromium | 复用已安装 Chrome，零下载；跨机器 / CI 可能需要安装浏览器或改配置 |
| 断言 | UI 断言 + 关键路径 API 核对 | 只断言 UI | 防止「界面看似正确、数据未正确落库」；刷新持久化验证数据真实写入 |
| 可观测性 | `trace: retain-on-failure`、失败截图、HTML 报告 | 只保留终端日志 | 失败可回放、可分享；日常通过时无额外重视频开销 |
| 服务启动 | Playwright `webServer` 自动启动 `/api/health` 就绪检查 | 手工先起服务 | CI 一条命令可跑；`reuseExistingServer: false` 防旧进程 |

## 3. 决策

1. **真实全栈**：Playwright 的 `webServer` 启动真实 `server/index.js`，环境变量固定 `DB_PATH=:memory:`、`PORT=4173`（可用 `E2E_PORT` 覆盖）、`NODE_ENV=test`；健康检查通过 `/api/health` 判断就绪。
2. **串行 + 数据重置**：`workers: 1`、`fullyParallel: false`；每个用例前 `resetData(request)`：删除所有任务 → 删除 `id > 3` 的自定义项目（`force=true`）→ 将默认项目 1/2/3 恢复名称与颜色。
3. **Arrange–Act–Assert 分工**：造数通过 API（`createTask` / `getProjectId`）；用户路径通过 UI 操作；关键写入通过 UI 与 API 双端核对。
4. **失败可观测**：本地 `retries: 0`；CI `retries: 1`；`trace: retain-on-failure`、`screenshot: only-on-failure`、`video: off`；`list` + `html` reporter。
5. **不使用固定等待**：全部使用 Web-first 断言和状态等待（如 `loadingState` 隐藏）；不写 `waitForTimeout`。
6. **约束**：用例不删除默认项目（`resetData` 只恢复其名称 / 颜色，不重建）；若未来需要测试删除默认项目，应先扩展重置逻辑。

## 4. 影响

### 正面

- 测试运行即验证真实 API、SQLite 外键与刷新后的持久化；
- 不污染本机开发数据；无需手工准备数据库；
- 用例可单独运行：`npx playwright test -g "创建任务"`；
- 失败有 trace / 截图 / 报告，排障路径清晰；
- 新成员只需 `npm run test:e2e` 一条命令。

### 负面 / 限制

- 串行执行限制了总吞吐；用例数量大时运行时间线性增长；
- `resetData` 与默认项目 ID 1/2/3 存在约定；若种子逻辑改变需要同步更新 `helpers.js`；
- 内存库每次运行重新开始，不覆盖真实文件库的备份 / 迁移 / 重启恢复；
- 仅 Chrome 一个浏览器引擎；无头模式下不覆盖真实设备的触摸手势等；
- `channel: 'chrome'` 要求机器已安装 Chrome；
- 失败路径（E2E-16/17）使用 `page.route` mock，不验证真实 500/400 的服务端逻辑（服务端校验由 API 测试覆盖）。

## 5. 扩展路线

| 触发条件 | 演进方案 |
| --- | --- |
| 用例变多、串行时间不可接受 | 每个 worker 使用独立端口 + 独立 SQLite 文件；或测试环境专用重置接口；`fullyParallel: true` + 按文件 / 标签分片 |
| E2E 规模扩大 | 分层：`@smoke`（PR 必跑）+ `@regression`（合并后 / 定时）；更多边界下沉到 API / 组件测试 |
| 增加登录 / 多用户 | 通过 API 或 storageState 复用登录态；每个 worker 独立用户或租户 |
| 文件库 / 迁移需要验证 | 增加独立进程集成测试：临时文件库 → 写数据 → 优雅退出 → 重启 → 校验 |
| 多浏览器需求 | 在配置中启用 Chromium / WebKit / Firefox 项目；注意日期与动画差异 |

## 6. 验证

- v1 阶段 18 个 E2E 用例全绿，约 19s；v2 后 30 个 E2E 约 47s、18 个 API 全绿（2026-12-21）；
- v1 阶段 `--repeat-each=2` 共 36 次全绿；v2 尚未做同等复测；
- 文件数据库经手工验证：启动 → 创建任务 → 收到 SIGTERM 优雅退出 → 重启 → 任务仍在。
