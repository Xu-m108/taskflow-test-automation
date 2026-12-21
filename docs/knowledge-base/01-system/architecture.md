# 系统架构与模块职责

> 适用场景：新成员上手、方案评审、改动前评估影响范围。
> 事实源：`server/`、`public/`、`tests/`、`playwright.config.js`。

## 1. 一句话概览

TaskFlow 是一个**单进程全栈 Web 应用**：Express 提供 REST API 与静态资源，SQLite 持久化数据，浏览器端为原生 JavaScript 单页应用；Playwright 通过真实浏览器驱动整套系统完成 E2E 验证。

## 2. 架构图

```text
┌──────────────────────────── 浏览器（Chrome） ────────────────────────────┐
│  public/index.html  ──  语义化 DOM + 3 个原生 <dialog>                    │
│  public/styles.css  ──  设计变量、桌面 / 移动端响应式样式                  │
│  public/app.js      ──  状态、API 封装、渲染、事件委托、Toast / 确认框       │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │ fetch /api/*（JSON）
┌───────────────────────────────────▼──────────────────────────────────────┐
│                        Express 5（server/app.js）                         │
│  路由 → 参数校验 → 业务规则 → SQL（参数化）→ 统一错误格式                   │
│  createApp({ db, publicDir }) 可被不同入口复用                             │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │ node:sqlite（同步 API，外键开启）
┌───────────────────────────────────▼──────────────────────────────────────┐
│  SQLite：projects / tasks / subtasks / reminders / saved_views / templates / undo_operations
│  生产：data/todo.db（文件，WAL）   测试：:memory:（每次全新）               │
└──────────────────────────────────────────────────────────────────────────┘

测试体系：
  Playwright E2E ── 启动真实服务（webServer）+ Chrome ── 浏览器操作 + 状态断言 + API 核对
  node:test API ── 直接 createApp({ db: openDatabase(':memory:') }) ── 随机端口 + fetch
```

## 3. 模块职责

| 文件 | 职责 | 关键点 |
| --- | --- | --- |
| `server/index.js` | 进程入口 | 读取 `PORT` / `HOST` / `DB_PATH`；创建数据目录；启动监听；SIGINT/SIGTERM 时先关服务、再关库；2 秒兜底退出 |
| `server/db.js` | 打开数据库与初始化 | 建表、索引、外键；首次运行写入默认项目「工作 / 个人 / 学习」；文件库启用 WAL；v2 自动补齐新增字段与表 |
| `server/domain.js` | 纯领域函数 | 日期 / 时间加减、逾期判断、提醒基准与计算、重复规则规范化、下一次重复日期、LIKE 转义 |
| `server/app.js` | 全部 REST 路由与统一错误处理 | 校验与领域规则集中在此；`createApp` 依赖注入 `db`，便于测试使用内存库；v2 增加批量、撤销、视图、模板、提醒与导入导出 |
| `public/index.html` | 页面骨架与可访问性语义 | 侧边栏、顶栏、统计卡、任务面板、9 个原生 `<dialog>`、提醒面板、`aria-*` 属性、`label for` |
| `public/styles.css` | 视觉与响应式 | 桌面固定侧边栏；≤960px 抽屉式侧边栏；≤640px 紧凑布局；日历 / 批量栏 / 提醒面板样式；`prefers-reduced-motion` |
| `public/app.js` | 前端全部逻辑 | 无框架；`api()` 统一请求；`refreshData()` 并发拉取 projects / stats / tasks；快速添加解析、日历拖拽、提醒轮询、批量与撤销、视图与模板 |
| `playwright.config.js` | E2E 运行配置 | 真实服务、内存库、串行、Chrome、失败 trace / 截图、HTML 报告 |
| `tests/*/e2e/*` | 30 个 E2E 用例（18 个基线 + 12 个新功能） | 见 [用例目录](../02-testing/test-case-catalog.md)、[tests/README.md](../../../tests/README.md) |
| `tests/*/api/*.test.js` | 18 个 API 用例（9 个基线 + 9 个新功能） | 独立内存库 + 随机端口，见 [API 与领域规则](api-and-domain.md) |

## 4. 关键数据流

### 4.1 初始加载

```text
openApp → page.goto('/')
  → 静态资源 → app.js 执行 → 首次 render()（加载态）
  → refreshData() 并发请求：
       GET /api/projects
       GET /api/stats?today=<浏览器本地日期>[&projectId=]
       GET /api/tasks?<当前筛选与排序>
  → 全部成功后一次性写入 state → render()
  → 任一失败：记录 loadError → 展示错误横幅 + 重试按钮
```

设计要点：

- `refreshSeq`：每次刷新递增序号，只接受最新一次请求的结果，避免慢请求覆盖新状态（防竞态）。
- `stats` 的 `today` 由浏览器传入，保证「逾期 / 今日到期」与用户本地日期一致。
- 首屏加载失败时，不展示空状态误导用户，而是展示错误横幅与重试。

### 4.2 写操作后的刷新模型

所有写操作（新建 / 编辑 / 删除 / 勾选 / 切换项目 / 搜索 / 排序）完成后都调用 `refreshData()`，**服务端是唯一事实源**，前端不做复杂的本地同步。对本项目这种数据规模，简单可靠优先。

新建任务后有一个体验规则：自动重置状态 / 优先级 / 搜索筛选，使新任务立即可见；若在项目视图里把任务建到了另一个项目，则自动切换到目标任务所属项目。

### 4.3 跨项目与统计口径

- `projects` 接口的计数是每个项目的 `taskCount`（全部任务）与 `activeCount`（进行中）。
- `stats` 接口受 `projectId` 影响：项目视图下的统计、进度与「清除已完成」数量都基于当前项目。
- 任务列表的筛选与统计口径相互独立：按优先级 / 搜索筛选只影响列表，不改变统计卡（对应 E2E「按优先级筛选只影响列表，不改变统计口径」）。

### 4.4 v2 增量数据流

- **快速添加**：前端解析日期 / 时间 / `#项目` / 优先级 / 提醒为 chips，未知项目直接阻止提交；确认后走 `POST /api/tasks`，创建成功展示 5 秒撤销。
- **提醒**：页面打开时每 30 秒调用 `POST /api/reminders/poll`，页面重新可见时立即检查；同一提醒只触发一次，超过 24 小时的错过提醒不再补发；稍后提醒会生成新的 `snooze` 提醒。
- **重复任务**：`PATCH /api/tasks/:id { completed: true }` 在同一事务中生成下一期；下一期继承字段并重置子任务勾选，标记 `pristine`；取消完成时回滚尚未编辑的自动下一期。
- **批量与撤销**：`POST /api/tasks/batch` 在事务中执行，返回 `undoToken`；前端展示 5 秒 Toast，服务端令牌保留 10 分钟。
- **日期视图 / 日历 / 保存视图**：列表与统计共用 `dateScope` / `dueType` 口径；`GET /api/nav-counts` 提供侧边栏计数；当前保存视图 ID 写入 URL，刷新后保持。
- **导入 / 导出**：导出为全量 JSON 或 CSV；导入采用覆盖恢复，在单事务中校验并替换，失败整体回滚。

## 5. 运行环境

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 监听端口 |
| `HOST` | `127.0.0.1` | 默认仅本机；局域网访问可设 `0.0.0.0` |
| `DB_PATH` | `data/todo.db` | SQLite 文件路径；`:memory:` 表示内存库 |

- 依赖：`express`（运行）、`@playwright/test`（开发）。
- Node.js：≥ 22.5（使用内置 `node:sqlite`，开发与验证环境 v22.22.1）。
- 启动：`npm start`；开发热重启：`npm run dev`。
- 启动脚本使用 `--disable-warning=ExperimentalWarning` 抑制 `node:sqlite` 的实验特性警告。

## 6. 扩展点与已知边界

| 需求 | 当前状态 | 延展方向 |
| --- | --- | --- |
| 多用户 / 权限 | 不支持，单用户本地系统 | 增加 `users`、`projects.owner_id`、会话认证；API 层加鉴权中间件 |
| 数据库扩展到 PostgreSQL | 使用 `node:sqlite` 同步 API | 抽象 repository 层，替换驱动；SQL 基本可复用 |
| 更大规模 E2E | 单 worker + 内存库串行 | 每个 worker 独立端口 + 独立 DB 文件；或测试专用重置接口 |
| 前端工程化 | 原生 JS 单文件 | 拆分组件 / 引入框架时保留语义化结构与 API 封装，同步评估定位策略（见 ADR-001） |
| 部署 | 单进程 + 本地文件库 | 需注意 SQLite 单写者与文件持久化；公网部署必须加认证、HTTPS、反向代理 |
| 错误监控 | 仅控制台 / 统一 JSON 错误 | 接入结构化日志与错误追踪，记录 requestId |
| 系统级提醒推送 | 依赖 TaskFlow 页面打开时轮询 | 引入 PWA / 服务端推送通道；当前是明确边界 |

## 7. 关联阅读

- [API 与领域规则](api-and-domain.md)
- [ADR-003：技术栈与存储选型](../03-decisions/ADR-003-stack-and-storage.md)
- [ADR-002：E2E 架构](../03-decisions/ADR-002-e2e-test-architecture.md)
- [E2E 测试手册](../02-testing/e2e-playbook.md)
- [需求摘要：TaskFlow 新功能](../../requirements/taskflow-v2.md)
- [v2 测试验证归档](../06-archive/TaskFlow%20新功能需求文档/2026-12-21-test-verification.md)
